const fs = require("fs");
const path = require("path");
const qrcode = require("qrcode");
const htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const moment = require("moment");

const User = require("../../models/User");
const CreditInvoice = require("../../models/CreditInvoice");
const Logo = require("../../models/Logo");
const countries = require("../../services/countries.json");

const fetch = async (req, res) => {
  const { userId, search, agentId } = req.query;
  const user = await User.findById(userId);
  let query = {};
  if (user.role == "agent") {
    query.agent = userId;
  } else if (agentId !== "all") {
    query.agent = agentId;
  }
  if (search !== "" && !isNaN(search)) {
    query.amount = Number(search);
  }
  const invoices = await CreditInvoice.find(query)
    .sort({ createdAt: -1 })
    .populate("agent");
  res.json(invoices);
};

const fetchById = async (req, res) => {
  const { id } = req.params;
  const invoice = await CreditInvoice.findById(id).populate("agent");
  res.json(invoice);
};

const create = async (req, res) => {
  try {
    let invoice = req.body;
    const user = await User.findById(invoice.agent).populate("currency");
    const availableOverdraft = Number(user.overdraft) + Number(invoice.amount);
    await user.update({
      overdraft: availableOverdraft,
    });
    invoice["previousOverdraft"] = user.overdraft;
    invoice["availableOverdraft"] = availableOverdraft;
    invoice = await CreditInvoice.create(invoice);

    const data = JSON.stringify({
      invoiceNumber: invoice._id,
      agentName: user.firstName + " " + user.lastName,
      amount: invoice.amount,
      date: invoice.createdAt,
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
      invoiceId: invoice._id.toString(),
      agentName: user.firstName + " " + user.lastName,
      corpName: user.corpName,
      address: user.address,
      city: user.city,
      country: countries.find((country) => country.abbreviation == user.country)
        .name,
      createdAt: moment(invoice.createdAt).format("Do MMM YY"),
      previousOverdraft: invoice.previousOverdraft,
      addedOverdraft: invoice.amount,
      availableOverdraft: invoice.availableOverdraft,
      currency: user.currency.name.toUpperCase(),
      note: invoice.note,
    };

    const invoiceTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/invoicePdf.ejs"),
      "utf-8"
    );
    const compileInvoiceTemplate = handlebars.compile(invoiceTemplate);
    const invoiceHtml = compileInvoiceTemplate(params);
    const output = await htmlToPdf.generatePdf(
      { content: invoiceHtml },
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

    await invoice.update({
      qrcode: qrcodeFileName,
      pdf: pdfFileName,
    });

    res.json({
      status: true,
      msg: "Successfully created.",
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
    const invoice = req.body;
    await CreditInvoice.findByIdAndUpdate(id, invoice);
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
    await CreditInvoice.findByIdAndDelete(id);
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

module.exports = {
  fetch,
  fetchById,
  create,
  update,
  remove,
};
