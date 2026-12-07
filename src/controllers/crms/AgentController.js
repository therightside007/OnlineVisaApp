const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const qrcode = require("qrcode");
const htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const sgMail = require("@sendgrid/mail");
const User = require("../../models/User");
const Application = require("../../models/Application");
const Category = require("../../models/Category");
const Group = require("../../models/Group");
const StripeAccount = require("../../models/StripeAccount");
const Currency = require("../../models/Currency");
const Setting = require("../../models/Setting");
const Receipt = require("../../models/Receipt");
const CreditInvoice = require("../../models/CreditInvoice");
const Logo = require("../../models/Logo");
const ActionLog = require("../../models/ActionLog");
const moment = require("moment");
const countries = require("../../services/countries.json");

const init = async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  const groups = await Group.find().sort({ name: 1 });
  const currencies = await Currency.find().sort({ name: 1 });
  const stripeAccounts = await StripeAccount.find().sort({ name: 1 });
  const agents = await User.find({ role: "agent" })
    .sort({ name: 1 })
    .populate(["category", "group", "currency", "stripeAccount"]);
  res.json({
    categories,
    groups,
    currencies,
    stripeAccounts,
    agents,
  });
};

const create = async (req, res) => {
  try {
    let agent = req.body;
    const password = agent.password;
    const salt = bcrypt.genSaltSync(10);
    agent.email = agent.email.toLowerCase();
    agent.password = bcrypt.hashSync(password, salt);
    let user = await User.findOne({ email: agent.email });
    if (user) {
      res.json({
        status: false,
        msg: "The email already exists.",
      });
    } else {
      agent = await User.create({
        ...agent,
        plainPassword: password,
        status: true,
      });

      res.json({
        status: true,
        msg: "Successfully registered, Please check your email.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetch = async (req, res) => {
  let { search } = req.query;
  let agents = await User.find({
    $and: [
      {
        role: "agent",
      },
      {
        $or: [
          {
            firstName: new RegExp(search, "i"),
          },
          {
            lastName: new RegExp(search, "i"),
          },
          {
            nickName: new RegExp(search, "i"),
          },
          {
            corpName: new RegExp(search, "i"),
          },
          {
            email: new RegExp(search, "i"),
          },
          {
            phone: new RegExp(search, "i"),
          },
        ],
      },
    ],
  }).populate(["category", "group", "currency", "stripeAccount"]);
  res.json(agents);
};

const fetchById = async (req, res) => {
  let { id } = req.params;
  let agent = await User.findById(id);
  res.json(agent);
};

const update = async (req, res) => {
  try {
    const { id } = req.params;
    let agent = req.body;
    const _agent = await User.findById(id);
    if (agent.email) agent.email = agent.email.toLowerCase();
    if (agent.password !== undefined) {
      if (agent.password !== "") {
        let salt = bcrypt.genSaltSync(10);
        agent.plainPassword = agent.password;
        agent.password = bcrypt.hashSync(agent.password, salt);
      } else {
        delete agent.password;
      }
    }
    await User.findByIdAndUpdate(id, agent);
    if (agent.credit && Number(_agent.credit) !== agent.credit) {
      await ActionLog.create({
        agent: id,
        type: "ADMINISTRATOR",
        price: Number(agent.credit) - Number(_agent.credit),
        previousCredit: Number(_agent.credit),
        availableCredit: Number(agent.credit),
      });
    }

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
    await Application.deleteMany({
      agent: id,
    });
    await Receipt.deleteMany({
      agent: id,
    });
    await User.findByIdAndDelete(id);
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

const charge = async (req, res) => {
  try {
    const { amount, currency } = req.body;
    const setting = await Setting.findOne();
    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY_AGENT
        ? setting.STRIPE_SECRET_KEY_AGENT
        : process.env.STRIPE_SECRET_KEY_AGENT
    );
    const data = await stripe.paymentIntents.create({
      amount: amount * 100,
      currency: currency,
      automatic_payment_methods: {
        enabled: true,
      },
      metadata: {
        reference_id: moment().unix(),
      },
    });

    const { client_secret: clientSecret } = data;

    res.json({
      status: true,
      data: data,
      clientSecret,
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const confirmCharge = async (req, res) => {
  try {
    const { agentId, amount, referenceId, transactionId } = req.body;
    const isCharged = await Receipt.findOne({
      referenceId,
      transactionId,
      status: "paid",
    });
    if (isCharged) {
      return res.json({
        status: false,
        pdfLink: `/uploads/pdfs/${isCharged.pdf}`,
        msg: "Your credit is already charged.",
      });
    } else {
      const user = await User.findById(agentId).populate("currency");
      const credit = Number(user.credit) + Number(amount);
      await ActionLog.create({
        agent: user._id,
        type: "ADD_CREDIT_E1",
        price: Number(amount),
        previousCredit: Number(user.credit),
        availableCredit: credit,
      });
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

      let receivedDate = "";
      const setting = await Setting.findOne();
      const stripe = require("stripe")(
        setting !== null && setting.STRIPE_SECRET_KEY_AGENT
          ? setting.STRIPE_SECRET_KEY_AGENT
          : process.env.STRIPE_SECRET_KEY_AGENT
      );
      let paymentIntent;
      try {
        paymentIntent = await stripe.paymentIntents.retrieve(transactionId);
      } catch (err) {
        console.log(err);
      }

      const paymentStatus = paymentIntent.status;
      let payStatus = "";

      if (
        paymentStatus === "succeeded" &&
        paymentIntent.amount_received === paymentIntent.amount
      ) {
        payStatus = "paid";
        receivedDate = new Date(paymentIntent.created * 1000);
      } else if (
        paymentStatus === "succeeded" &&
        paymentIntent.amount_received < paymentIntent.amount
      ) {
        payStatus = "transit";
      } else {
        payStatus = "failed";
      }

      if (payStatus !== "failed") {
        const receipt = await Receipt.create({
          agent: agentId,
          totalPaid: amount,
          previousCredit: user.credit,
          totalCredit: credit,
          currency: user.currency.name,
          isDeduction: false,
          paymentType: "online",
          referenceId: referenceId,
          transactionId: transactionId,
          receivedDate: receivedDate,
          status: payStatus,
        });

        const data = JSON.stringify({
          receiptNumber: receipt._id,
          agentName: user.firstName + " " + user.lastName,
          transactionAmount: amount,
          date: receipt.createdAt,
        });

        let qrcodeFileName = `qrcode_${Date.now()}.png`;
        await qrcode.toFile(
          `uploads/qrcodes/${qrcodeFileName}`,
          data.toString()
        );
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
          country: countries.find(
            (country) => country.abbreviation == user.country
          ).name,
          city: user.city,
          address: user.address,
          createdAt: moment(receipt.createdAt).format("Do MMM YY"),
          totalPaid: receipt.totalPaid.toFixed(2),
          totalCredit: receipt.totalCredit.toFixed(2),
          previousCredit: receipt.previousCredit.toFixed(2),
          currency: user.currency.name.toUpperCase(),
          isDeduction: false,
          note: "",
        };
        const receiptTemplate = fs.readFileSync(
          path.join(__dirname, "../../templates/receiptPdf.ejs"),
          "utf-8"
        );
        const options = {
          css: `.container {
          padding: 20px;
        }`,
        };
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
        return res.json({
          status: true,
          pdfLink: `/uploads/pdfs/${pdfFileName}`,
          msg: "Successfully charged.",
        });
      } else {
        return res.json({
          status: false,
          msg: "Your payment was not successful, please try again",
        });
      }
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const sendMailAndSms = async (req, res) => {
  try {
    const { id, password } = req.body;
    const salt = bcrypt.genSaltSync(10);
    const plainPassword = password;
    const newPassword = bcrypt.hashSync(password, salt);

    await User.findByIdAndUpdate(id, {
      plainPassword: plainPassword,
      password: newPassword,
    });

    const agent = await User.findById(id);

    const setting = await Setting.findOne();
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/Group-88.svg`;

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    const welcomeEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/welcomeEmail.ejs"),
      "utf-8"
    );
    const welcomeParams = {
      logoUrl: logoUrl,
      agentName: `${agent.firstName} ${agent.lastName}`,
      corpName: `${agent.corpName}`,
      username: `${agent.email}`,
      password: `${password}`,
      followLink: `${process.env.BASE_URL}/crms/login`,
      contactUsLink: `${process.env.BASE_URL}/contact-us`,
    };
    const compiledWelcomeEmailTemplate =
      handlebars.compile(welcomeEmailTemplate);
    const welcomeEmailHtml = compiledWelcomeEmailTemplate(welcomeParams);
    await sgMail.send({
      to: agent.email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Welcome to IrVisa System.",
      html: welcomeEmailHtml,
    });

    // SEND SMS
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

    let content = `Welcome to IrVisa\r\n\r\n`;
    content += `Dear ${agent.corpName}\r\n\r\n`;
    content += `We are delighted to welcome you to the irVisa system. As a signed agent, you now have access to a range of features and tools that will help you manage your visa applications with ease and efficiency.\r\n\r\n`;
    content += `Your login details are as follows:\r\n\r\n`;
    content += `Username: ${agent.email}\r\n`;
    content += `Password: ${password}\r\n\r\n`;
    content += `To access your account, please use the following link:\r\n`;
    content += `${process.env.BASE_URL}/crms/login\r\n\r\n`;
    content += `Once you have logged in, you will be able to submit visa applications, track their progress, communication with our team, and receive real-time updates on the status of your applications.\r\n\r\n`;
    content += `We encourage you to explore the system's features and functionalities to make the most of our services. If you have any questions or need assistance with the system, please do not hesitate to contact us.\r\n\r\n`;
    content += `Thank you for services. If you have any further queriese, please do not hesitate to contact us.\r\n\r\n`;
    content += `Kind regards\r\n`;
    content += `IrVisa.online`;

    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
      to: `+${agent.phone}`,
    });

    res.json({
      status: true,
      msg: "Successfully sent!",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchActionLogs = async (req, res) => {
  const { userId, agent, page, pageSize } = req.query;
  const user = await User.findById(userId);
  const skip = (page - 1) * pageSize;
  let query = {};
  if (user.role === "agent") {
    query.agent = userId;
  } else {
    if (agent !== "_") query.agent = agent;
  }

  const logs = await ActionLog.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(pageSize))
    .populate({
      path: "agent",
      populate: {
        path: "currency",
      },
    });
  return res.json(logs);
};

module.exports = {
  init,
  create,
  fetch,
  fetchById,
  update,
  remove,
  charge,
  confirmCharge,
  sendMailAndSms,
  fetchActionLogs,
};
