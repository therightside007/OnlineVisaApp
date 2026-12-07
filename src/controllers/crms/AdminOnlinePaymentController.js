const fs = require("fs");
const path = require("path");
const handlebars = require("handlebars");
const sgMail = require("@sendgrid/mail");
const AdminOnlinePayment = require("../../models/AdminOnlinePayment");
const Setting = require("../../models/Setting");
const Logo = require("../../models/Logo");

const fetch = async (req, res) => {
  try {
    const { stripeAccount } = req.query;
    console.log(stripeAccount);
    const paymentLinks = await AdminOnlinePayment.find({
      stripeAccount: stripeAccount,
    })
      .sort({ createdAt: -1 })
      .populate("admin");
    return res.json({
      status: true,
      result: paymentLinks,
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
    const recentPaymentLinks = await AdminOnlinePayment.find({
      status: "pending",
    })
      .sort({ createdAt: -1 })
      .limit(3)
      .populate("admin");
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
    return res.json({
      status: true,
      result: {},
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
    await AdminOnlinePayment.create(data);
    const paymentLink = await AdminOnlinePayment.findOne()
      .sort({ createdAt: -1 })
      .populate("admin");
    return res.json({
      status: true,
      result: paymentLink,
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
    const { id, email, note } = req.body;
    const paymentLink = await AdminOnlinePayment.findById(id);
    const setting = await Setting.findOne();
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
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
      paymentLink: `${process.env.BASE_URL}/online-direct-payment?id=${paymentLink._id}`,
      note: note,
      companyName: "IrVisa",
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
      subject: `Payment link from IrVisa`,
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
    const { id, phone, note } = req.body;
    const paymentLink = await AdminOnlinePayment.findById(id);
    const setting = await Setting.findOne();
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
    content += `${process.env.BASE_URL}/online-direct-payment?id=${paymentLink._id}\r\n\r\n`;
    if (note) {
      content += `*** ${note} ***\r\n\r\n`;
    }
    content += `\r\n\r\nIrVisa`;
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
    await AdminOnlinePayment.findByIdAndUpdate(id, data);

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
    await AdminOnlinePayment.findByIdAndDelete(id);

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
