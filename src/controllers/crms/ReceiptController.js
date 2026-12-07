const fs = require("fs");
const path = require("path");
const qrcode = require("qrcode");
const htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const moment = require("moment");

const mongoose = require("mongoose");
const Receipt = require("../../models/Receipt");
const User = require("../../models/User");
const Application = require("../../models/Application");
const Logo = require("../../models/Logo");
const CreditInvoice = require("../../models/CreditInvoice");
const EmailReceipt = require("../../models/EmailReceipt");
const SMSReceipt = require("../../models/SMSReceipt");
const countries = require("../../services/countries.json");
const Payout = require("../../models/Payout");
const ActionLog = require("../../models/ActionLog");

const fetch = async (req, res) => {
  try {
    let receipts = [];
    const { role, search, agentId } = req.query;
    if (role === "admin") {
      if (search == "all") {
        receipts = await Receipt.find()
          .sort({ createdAt: -1 })
          .populate("agent");
      } else {
        receipts = await Receipt.find({
          agent: search,
        })
          .sort({ createdAt: -1 })
          .populate("agent");
      }
    } else {
      receipts = await Receipt.find({
        agent: agentId,
      }).sort({ createdAt: -1 });
    }
    res.json(receipts);
  } catch (err) {
    res.json({
      status: true,
      msg: err.message,
    });
  }
};

const fetchById = async (req, res) => {
  const { id } = req.params;
  const receipt = await Receipt.findById(id).populate("agent");

  res.json({
    receipt: receipt,
    country: countries.find(
      (country) => country.abbreviation == receipt.agent.country
    ).name,
  });
};

const fetchAllById = async (req, res) => {
  const { ids, searchFrom, searchTo } = req.body;
  let receipts = [];
  if (ids.length > 0) {
    for (let id = 0; id < ids.length; id++) {
      let result = await Receipt.findOne({
        _id: ids[id],
      });
      receipts.push(result);
    }
  } else {
    receipts = await Receipt.find({
      createdAt: {
        $gte: new Date(searchFrom),
        $lte: new Date(searchTo),
      },
    });
  }
  res.json({
    status: true,
    receipts,
  });
};

const onlineFetch = async (req, res) => {
  try {
    let receipts = [];
    const { role, search, agentId, searchFrom, searchTo } = req.query;
    if (role === "admin" || role === "super_admin") {
      if (search == "all") {
        receipts = await Receipt.aggregate([
          {
            $lookup: {
              from: "users",
              localField: "agent",
              foreignField: "_id",
              as: "agent",
            },
          },
          {
            $match: {
              $and: [
                { paymentType: "online" },
                {
                  createdAt: {
                    $gte: new Date(searchFrom),
                    $lte: new Date(searchTo),
                  },
                },
              ],
            },
          },
          {
            $sort: {
              createdAt: -1,
            },
          },
        ]).exec();
      } else {
        receipts = await Receipt.aggregate([
          {
            $lookup: {
              from: "users",
              localField: "agent",
              foreignField: "_id",
              as: "agent",
            },
          },
          {
            $match: {
              $and: [
                {
                  "agent.corpName": {
                    $regex: search,
                    $options: "i",
                  },
                },
                { paymentType: "online" },
                {
                  createdAt: {
                    $gte: new Date(searchFrom),
                    $lte: new Date(searchTo),
                  },
                },
              ],
            },
          },
          {
            $sort: {
              createdAt: -1,
            },
          },
        ]).exec();
      }
    } else {
      receipts = await Receipt.find({
        agent: agentId,
        paymentType: "online",
      })
        .sort({ createdAt: -1 })
        .populate("agent");
    }
    res.json(receipts);
  } catch (err) {
    res.json({
      status: true,
      msg: err.message,
    });
  }
};

const payout = async (req, res) => {
  try {
    const payouts = await Payout.find();
    res.json({
      status: true,
      data: payouts,
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const create = async (req, res) => {
  try {
    const { isDeduction, agentId, amount, applicationId, note, paymentType } =
      req.body;
    const user = await User.findById(agentId).populate("currency");
    const credit = Number(user.credit) + Number(amount);

    if (Number(user.credit) < 0 && Number(amount) + Number(user.credit) > 0) {
      await user.update({
        credit: credit,
        overdraft: 0,
      });

      await CreditInvoice.deleteMany({
        agent: agentId,
      });
    } else {
      await user.update({
        credit: credit,
      });
    }

    await ActionLog.create({
      agent: user._id,
      type: "ADD_CREDIT_E2",
      price: Number(amount),
      previousCredit: Number(user.credit),
      availableCredit: credit,
    });

    const receipt = await Receipt.create({
      agent: agentId,
      totalPaid: amount,
      previousCredit: user.credit,
      totalCredit: credit,
      currency: user.currency.name,
      isDeduction: isDeduction,
      note: typeof note !== "undefined" ? note : "",
      paymentType: paymentType,
    });

    let application = "";
    if (
      typeof isDeduction != "undefined" &&
      isDeduction &&
      applicationId !== "other"
    ) {
      application = await Application.findById(applicationId);
      await application.update({
        amount: Number(application.amount) - amount,
      });
    }

    const data = JSON.stringify({
      receiptNumber: receipt._id,
      agentName: user.firstName + " " + user.lastName,
      transactionAmount: amount,
      date: receipt.createdAt,
    });

    const qrcodeFileName = `qrcode_${Date.now()}.png`;
    await qrcode.toFile(`uploads/qrcodes/${qrcodeFileName}`, data.toString());
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    const qrcodeUrl = `${process.env.BASE_URL}/uploads/qrcodes/${qrcodeFileName}`;
    const params = {
      logoUrl: logoUrl,
      qrcodeUrl: qrcodeUrl,
      receiptId: receipt._id.toString(),
      agentName: user.firstName + " " + user.lastName,
      corpName: user.corpName,
      country: countries.find((country) => country.abbreviation == user.country)
        .name,
      city: user.city,
      address: user.address,
      createdAt: moment(receipt.createdAt).format("Do MMM YY"),
      totalPaid: receipt.totalPaid.toFixed(2),
      totalCredit: receipt.totalCredit.toFixed(2),
      previousCredit: receipt.previousCredit.toFixed(2),
      currency: user.currency.name,
      isDeduction: typeof isDeduction !== "undefined" ? isDeduction : false,
      isApplication: isDeduction && applicationId !== "other" ? true : false,
      firstName: application == "" ? "" : application.persons[0].firstName,
      lastName: application == "" ? "" : application.persons[0].lastName,
      passportNumber:
        application == "" ? "" : application.persons[0].passportNumber,
      submittedDate:
        application == ""
          ? ""
          : moment(application.createdAt).format("Do MMM YY"),
      note: typeof note !== "undefined" ? note : "",
    };
    const receiptTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/receiptPdf.ejs"),
      "utf-8"
    );
    const compiledReceiptTemplate = handlebars.compile(receiptTemplate);
    const receiptHtml = compiledReceiptTemplate(params);
    const output = await htmlToPdf.generatePdf(
      { content: receiptHtml },
      {
        width: " 855.6px",
        height: "1210.2px",
        margin: {
          top: "30px",
          left: "40px",
          right: "40px",
          bottom: "20px",
        },
      }
    );
    const pdfFileName = `pdf_${Date.now()}.pdf`;
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

    await receipt.update({
      qrcode: qrcodeFileName,
      pdf: pdfFileName,
    });

    res.json({
      status: true,
      pdfLink: `/uploads/pdfs/${pdfFileName}`,
      msg: "Successfully charged.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const update = async (req, res) => {
  try {
    const { id } = req.params;
    const { agentId, amount, paymentType } = req.body;
    const receipt = await Receipt.findById(id);
    const user = await User.findById(agentId).populate("currency");
    let credit = 0;
    if (agentId === receipt.agent.toString()) {
      const increaseAmount = Number(amount) - Number(receipt.totalPaid);
      credit =
        Number(user.credit) + Number(increaseAmount) > 0
          ? Number(user.credit) + Number(increaseAmount)
          : 0;
    } else {
      credit = Number(user.credit) + Number(amount);
    }
    await user.update({
      credit: credit,
    });
    if (fs.existsSync(`uploads/qrcodes/${receipt.qrcode}`)) {
      fs.unlinkSync(`uploads/qrcodes/${receipt.qrcode}`);
    }
    if (fs.existsSync(`uploads/pdfs/${receipt.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${receipt.pdf}`);
    }
    await receipt.delete();

    receipt = await Receipt.create({
      agent: agentId,
      totalPaid: amount,
      totalCredit: credit,
      previousCredit: user.credit,
      currency: user.currency.name,
      paymentType: paymentType,
    });

    const data = JSON.stringify({
      receiptNumber: receipt._id,
      agentName: user.firstName + " " + user.lastName,
      transactionAmount: amount,
      date: receipt.createdAt,
    });

    const qrcodeFileName = `qrcode_${Date.now()}.png`;
    await qrcode.toFile(`uploads/qrcodes/${qrcodeFileName}`, data.toString());
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    const qrcodeUrl = `${process.env.BASE_URL}/uploads/qrcodes/${qrcodeFileName}`;
    const params = {
      logoUrl: logoUrl,
      qrcodeUrl: qrcodeUrl,
      receiptId: receipt._id.toString(),
      agentName: user.firstName + " " + user.lastName,
      corpName: user.corpName,
      country: countries.find((country) => country.abbreviation == user.country)
        .name,
      city: user.city,
      address: user.address,
      createdAt: moment(receipt.createdAt).format("Do MMM YY"),
      totalPaid: receipt.totalPaid.toFixed(2),
      totalCredit: receipt.totalCredit.toFixed(2),
      previousCredit: receipt.previousCredit.toFixed(2),
      currency: user.currency.name.toUpperCase(),
    };
    const receiptTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/receiptPdf.ejs"),
      "utf-8"
    );
    const compiledReceiptTemplate = handlebars.compile(receiptTemplate);
    const receiptHtml = compiledReceiptTemplate(params);
    const output = await htmlToPdf.generatePdf(
      { content: receiptHtml },
      { format: "A4" }
    );
    const pdfFileName = `pdf_${Date.now()}.pdf`;
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

    await receipt.update({
      qrcode: qrcodeFileName,
      pdf: pdfFileName,
    });

    res.json({
      status: true,
      msg: "Successfully updated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const receipt = await Receipt.findById(id).populate("agent");
    const credit = Number(receipt.agent.credit) - Number(receipt.totalPaid);
    await ActionLog.create({
      agent: receipt.agent._id,
      type: "DELETE_RECEIPT",
      price: -Number(receipt.totalPaid),
      previousCredit: Number(receipt.agent.credit),
      availableCredit: credit,
    });

    await receipt.agent.update({
      credit: credit,
    });

    if (fs.existsSync(`uploads/qrcodes/${receipt.qrcode}`)) {
      fs.unlinkSync(`uploads/qrcodes/${receipt.qrcode}`);
    }
    if (fs.existsSync(`uploads/pdfs/${receipt.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${receipt.pdf}`);
    }
    await receipt.delete();

    res.json({
      status: true,
      msg: "Successfully deleted.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchEmailReceipts = async (req, res) => {
  const { userId, agentId, from, to } = req.query;
  const user = await User.findById(userId);
  let receipts = [];
  if (user.role == "admin" || user.role == "super_admin") {
    let match = {};
    if (agentId == "all") {
      match = {
        createdAt: {
          $gte: new Date(from),
          $lte: new Date(to),
        },
      };
    } else {
      match = {
        agent: agentId,
        createdAt: {
          $gte: new Date(from),
          $lte: new Date(to),
        },
      };
    }
    receipts = await EmailReceipt.aggregate([
      {
        $lookup: {
          from: "users",
          localField: "agent",
          foreignField: "_id",
          as: "agentDetail",
        },
      },
      {
        $match: match,
      },
      {
        $group: {
          _id: "$agent",
          agent: {
            $first: {
              $first: "$agentDetail",
            },
          },
          cost: {
            $first: "$cost",
          },
          totalEmails: {
            $count: {},
          },
          totalDeducted: {
            $sum: "$cost",
          },
        },
      },
    ]);
  } else {
    receipts = await EmailReceipt.aggregate([
      {
        $match: {
          agent: userId,
          createdAt: {
            $gte: from,
            $lte: to,
          },
        },
      },
      {
        $group: {
          _id: "$agent",
          cost: {
            $first: "$cost",
          },
          totalEmails: {
            $count: {},
          },
          totalDeducted: {
            $sum: "$cost",
          },
        },
      },
    ]);
  }
  res.json(receipts);
};

const emailExport = async (req, res) => {
  const agentIds = req.body.ids;
  const receipts = await EmailReceipt.find({
    agent: {
      $in: agentIds,
    },
  }).populate(["agent", "application"]);
  res.json(receipts);
};

const fetchSMSReceipts = async (req, res) => {
  const { userId, agentId, from, to } = req.query;
  const user = await User.findById(userId);
  let receipts = [];
  if (user.role == "admin" || user.role == "super_admin") {
    let match = {};
    if (agentId == "all") {
      match = {
        createdAt: {
          $gte: new Date(from),
          $lte: new Date(to),
        },
      };
    } else {
      match = {
        agent: agentId,
        createdAt: {
          $gte: from,
          $lte: to,
        },
      };
    }
    receipts = await SMSReceipt.aggregate([
      {
        $lookup: {
          from: "users",
          localField: "agent",
          foreignField: "_id",
          as: "agentDetail",
        },
      },
      {
        $match: match,
      },
      {
        $group: {
          _id: "$agent",
          agent: {
            $first: {
              $first: "$agentDetail",
            },
          },
          cost: {
            $first: "$cost",
          },
          totalSmss: {
            $count: {},
          },
          totalDeducted: {
            $sum: "$cost",
          },
        },
      },
    ]);
  } else {
    receipts = await SMSReceipt.aggregate([
      {
        $match: {
          agent: mongoose.Types.ObjectId(userId),
          createdAt: {
            $gte: from,
            $lte: to,
          },
        },
      },
      {
        $group: {
          _id: "$agent",
          cost: {
            $first: "$cost",
          },
          totalSmss: {
            $count: {},
          },
          totalDeducted: {
            $sum: "$cost",
          },
        },
      },
    ]);
  }
  res.json(receipts);
};

const smsExport = async (req, res) => {
  const agentIds = req.body.ids;
  const receipts = await SMSReceipt.find({
    agent: {
      $in: agentIds,
    },
  }).populate(["agent", "application"]);
  res.json(receipts);
};

module.exports = {
  fetch,
  fetchById,
  fetchAllById,
  onlineFetch,
  payout,
  create,
  update,
  remove,
  fetchEmailReceipts,
  emailExport,
  fetchSMSReceipts,
  smsExport,
};
