const sgMail = require("@sendgrid/mail");
const Contact = require("../models/Contact");
const Setting = require("../models/Setting");

const save = async (req, res) => {
  try {
    const contact = req.body;
    let setting = await Setting.findOne();
    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );

    await sgMail.send({
      to: "info@irvisa.online",
      from:
        setting !== null && setting.SENDGRID_USER
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: contact.reason,
      html: `<div>
                <div style="margin-bottom: 15px;">${contact.message}</div>
                <p style="text-align: right">From ${contact.email}</p>
            </div>`,
    });
    await Contact.create(contact);
    res.json({
      status: true,
      msg: "Successfully sent.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  save,
};
