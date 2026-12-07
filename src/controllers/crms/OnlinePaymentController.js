const OnlinePayment = require("../../models/OnlinePayment");
const Setting = require("../../models/Setting");
const User = require("../../models/User");
const Logo = require("../../models/Logo");
const EmailReceipt = require("../../models/EmailReceipt");
const SMSReceipt = require("../../models/SMSReceipt");
const ActionLog = require("../../models/ActionLog");
const sgMail = require("@sendgrid/mail");
const fs = require("fs");
const path = require("path");
const handlebars = require("handlebars");

const fetch = async (req, res) => {
  try {
    const { userId, accountId } = req.query;
    const user = await User.findById(userId);
    let onlinePaymentLinks = [];
    if (user.role == "admin" || user.role == "super_admin") {
      const agents = await User.find({ stripeAccount: accountId });
      const agentIds = agents.map((agent, idx) => agent._id);
      onlinePaymentLinks = await OnlinePayment.find({
        agent: { $in: agentIds },
      })
        .sort({ createdAt: -1 })
        .populate({
          path: "agent",
          populate: {
            path: "currency",
          },
        });
    } else {
      onlinePaymentLinks = await OnlinePayment.find({ agent: user._id })
        .sort({ createdAt: -1 })
        .populate({
          path: "agent",
          populate: {
            path: "currency",
          },
        });
    }

    return res.json({
      status: true,
      result: onlinePaymentLinks,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchRecent = async (req, res) => {
  try {
    const { agentId } = req.query;
    const recentPaymentLinks = await OnlinePayment.find({
      agent: agentId,
      status: "pending",
    })
      .sort({ createdAt: -1 })
      .limit(3)
      .populate({
        path: "agent",
        populate: {
          path: "currency",
        },
      });
    return res.json({
      status: true,
      result: recentPaymentLinks,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchById = async (req, res) => {
  try {
    const { id } = req.params;
    const onlinePaymentLink = await OnlinePayment.findById(id).populate({
      path: "agent",
      populate: {
        path: "currency",
      },
    });
    return res.json({
      status: true,
      result: onlinePaymentLink,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const create = async (req, res) => {
  try {
    const data = req.body;
    data["invoiceNo"] = Date.now();
    await OnlinePayment.create(data);
    const onlinePayment = await OnlinePayment.findOne()
      .sort({ createdAt: -1 })
      .populate({
        path: "agent",
        populate: {
          path: "currency",
        },
      });
    return res.json({
      status: true,
      result: onlinePayment,
      msg: "Successfully created.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const sendEmail = async (req, res) => {
  try {
    const { id, userId, email, note } = req.body;
    const paymentLink = await OnlinePayment.findById(id);
    const setting = await Setting.findOne();
    const agent = await User.findById(paymentLink.agent);
    const user = await User.findById(userId);
    if (user.role == "agent") {
      if (
        Number(user.credit) + Number(user.overdraft) <
        Number(user.costPerEmail)
      ) {
        return res.json({
          status: false,
          msg: "Your credit amount is too unsufficient to send email to the client.",
        });
      } else {
        await user.update({
          credit: Number(user.credit) - Number(user.costPerEmail),
        });
        await ActionLog.create({
          agent: user._id,
          type: "SEND_EMAIL",
          price: -Number(user.costPerEmail),
          previousCredit: Number(user.credit),
          availableCredit: Number(user.credit) - Number(user.costPerEmail),
        });
        await EmailReceipt.create({
          agent: user._id,
          email: email,
          cost: user.costPerEmail,
        });
      }
    }
    const logo = await Logo.findOne({ type: "email" });
    let logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    logoUrl = agent.avatar
      ? `${process.env.BASE_URL}/uploads/avatars/${agent.avatar}`
      : logoUrl;

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );

    const onlinePaymentEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/onlinePaymentEmail.ejs"),
      "utf-8"
    );
    const emailParams = {
      logoUrl: logoUrl,
      name: paymentLink.name,
      paymentLink: `${process.env.BASE_URL}/online-payment?id=${paymentLink._id}`,
      note: note,
      companyName: agent.corpName,
    };
    const compiledOnlinePaymentEmailTemplate = handlebars.compile(
      onlinePaymentEmailTemplate
    );
    const onlinePaymentEmailHtml =
      compiledOnlinePaymentEmailTemplate(emailParams);
    await sgMail.send({
      to: email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: `Payment link from ${agent.corpName}`,
      html: onlinePaymentEmailHtml,
    });

    return res.json({
      status: true,
      msg: "Successfully sent.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const sendSms = async (req, res) => {
  try {
    const { id, userId, phone, note } = req.body;
    const paymentLink = await OnlinePayment.findById(id);
    const user = await User.findById(userId);
    const agent = await User.findById(paymentLink.agent);
    const setting = await Setting.findOne();
    if (user.role == "agent") {
      if (
        Number(user.credit) + Number(user.overdraft) <
        Number(user.costPerEmail)
      ) {
        return res.json({
          status: false,
          msg: "Your credit amount is too unsufficient to send sms to the client.",
        });
      } else {
        await user.update({
          credit: Number(user.credit) - Number(user.costPerSMS),
        });
        await ActionLog({
          agent: user._id,
          type: "SEND_SMS",
          price: -Number(user.costPerSMS),
          previousCredit: Number(user.credit),
          availableCredit: Number(user.credit) - Number(user.costPerSMS),
        });
        await SMSReceipt.create({
          agent: user._id,
          phone: phone,
          cost: user.costPerSMS,
        });
      }
    }

    const TWILIO_API_KEY =
      setting !== null && setting.TWILIO_API_KEY !== ""
        ? setting.TWILIO_API_KEY
        : process.env.TWILIO_API_KEY;
    const TWILIO_API_SECRET_KEY =
      setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
        ? setting.TWILIO_API_SECRET_KEY
        : process.env.TWILIO_API_SECRET_KEY;
    const TWILIO_PHONE =
      setting !== null && setting.TWILIO_PHONE !== ""
        ? setting.TWILIO_PHONE
        : process.env.TWILIO_PHONE;
    const twilio = require("twilio")(TWILIO_API_KEY, TWILIO_API_SECRET_KEY);
    let content = `Dear ${paymentLink.name}\r\n\r\n`;
    content += `Please find below the payment link.\r\n`;
    content += `${process.env.BASE_URL}/online-payment?id=${paymentLink._id}\r\n\r\n`;
    if (note) {
      content += `*** ${note} ***\r\n\r\n`;
    }
    content += `\r\n\r\n${agent.corpName}`;
    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
      to: `+${phone}`,
    });

    return res.json({
      status: true,
      msg: "Successfully sent.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const update = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    await OnlinePayment.findByIdAndUpdate(id, data);
    return res.json({
      status: true,
      msg: "Successfully updated.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    await OnlinePayment.findByIdAndDelete(id);
    return res.json({
      status: true,
      msg: "Successfully deleted.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  fetch,
  fetchRecent,
  fetchById,
  create,
  sendEmail,
  sendSms,
  update,
  remove,
};
