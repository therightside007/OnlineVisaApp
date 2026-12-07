const path = require("path");
const fs = require("fs");
const moment = require("moment");
var htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const qrcode = require("qrcode");
const sgMail = require("@sendgrid/mail");
const Setting = require("../../models/Setting");
const GeneralInvoiceCompany = require("../../models/GeneralInvoiceCompany");
const GeneralInvoiceBank = require("../../models/GeneralInvoiceBank");
const GeneralInvoice = require("../../models/GeneralInvoice");
const Logo = require("../../models/Logo");

handlebars.registerHelper("multiply", function (a, b) {
  return Number(a * b).toFixed(2);
});

handlebars.registerHelper("currencyFormat", function (a) {
  return Number(a).toFixed(2);
});

const fetchCompanies = async (req, res) => {
  const { search } = req.query;
  const companies = await GeneralInvoiceCompany.find({
    $or: [
      {
        name: new RegExp(search, "i"),
      },
      {
        email: new RegExp(search, "i"),
      },
    ],
  });
  res.json(companies);
};

const fetchCompanyById = async (req, res) => {
  const { id } = req.params;
  const company = await GeneralInvoiceCompany.findById(id);
  res.json(company);
};

const createCompany = async (req, res) => {
  try {
    let data = req.body;
    if (req.file) {
      data["logo"] = req.file.filename;
    } else {
      data["logo"] = `${Date.now()}.png`;
      fs.copyFileSync(`uploads/logo.png`, `uploads/invoices/${data["logo"]}`);
    }
    await GeneralInvoiceCompany.create(data);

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

const updateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    let data = req.body;
    const company = await GeneralInvoiceCompany.findById(id);
    if (req.file) {
      if (fs.existsSync(`uploads/invoices/${company.logo}`)) {
        fs.unlinkSync(`uploads/invoices/${company.logo}`);
      }
      data["logo"] = req.file.filename;
    } else {
      data["logo"] = company.logo;
    }
    await company.update(data);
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

const deleteCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const company = await GeneralInvoiceCompany.findById(id);
    if (company.logo && fs.existsSync(`uploads/invoices/${company.logo}`)) {
      fs.unlinkSync(`uploads/invoices/${company.logo}`);
    }
    await company.delete();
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

const fetchBanks = async (req, res) => {
  const { search } = req.query;
  const banks = await GeneralInvoiceBank.find({
    $or: [
      {
        beneficiary: new RegExp(search, "i"),
      },
      {
        accountNo: new RegExp(search, "i"),
      },
      {
        sortCode: new RegExp(search, "i"),
      },
      {
        currency: new RegExp(search, "i"),
      },
    ],
  });
  res.json(banks);
};

const fetchBankById = async (req, res) => {
  const { id } = req.params;
  const bank = await GeneralInvoiceBank.findById(id);
  res.json(bank);
};

const createBank = async (req, res) => {
  try {
    const data = req.body;
    await GeneralInvoiceBank.create(data);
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

const updateBank = async (req, res) => {
  try {
    const { id } = req.params;
    let data = req.body;
    await GeneralInvoiceBank.findByIdAndUpdate(id, data);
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

const deleteBank = async (req, res) => {
  try {
    const { id } = req.params;
    await GeneralInvoiceBank.findByIdAndDelete(id);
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

const fetchInvoices = async (req, res) => {
  const { search } = req.query;
  const invoices = await GeneralInvoice.find({
    $or: [
      {
        invoiceNo: new RegExp(search, "i"),
      },
      {
        clientName: new RegExp(search, "i"),
      },
    ],
  }).sort({ issuedDate: -1, createdAt: -1 });
  res.json(invoices);
};

const fetchInvoiceById = async (req, res) => {
  const { id } = req.params;

  const invoice = await GeneralInvoice.findById(id).populate([
    "company",
    "bank",
  ]);

  res.json(invoice);
};

const getCurrencySymbol = (currency) => {
  switch (currency) {
    case "GBP":
      return "£";
    case "EURO":
      return "€";
    case "USD":
      return "$";
    default:
      return "£";
  }
};

const createInvoice = async (req, res) => {
  try {
    let data = req.body;
    data.bank = req.body.bank == "" ? null : req.body.bank;
    const pdfFileName = `invoice_${Date.now()}.pdf`;
    data["pdf"] = pdfFileName;
    let invoice = await GeneralInvoice.create(data);
    invoice = await GeneralInvoice.findById(invoice._id).populate([
      "company",
      "bank",
    ]);
    const invoicePdfTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/generalInvoicePdf.ejs"),
      "utf-8"
    );

    const currency = getCurrencySymbol(invoice.bank?.currency);

    const invoiceParams = {
      logoUrl: `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`,
      companyName: invoice.company?.name,
      companyAddress: invoice.company?.address,
      companyPhone: invoice.company?.phone,
      companyEmail: invoice.company?.email,
      invoiceNo: invoice.invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      amountDue: Number(invoice.totalAmount - invoice.paidAmount).toFixed(2),
      onlinePayLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
      descriptions: invoice.descriptions,
      note: invoice.note.trim(),
      currency: currency,
      bankAccountName: invoice.bank?.beneficiary,
      bankAccountNo: invoice.bank?.accountNo,
      bankAccountSortCode: invoice.bank?.sortCode,
    };
    const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
    const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);

    const output = await htmlToPdf.generatePdf(
      {
        content: invoicePdfHtml,
      },
      { format: "A4" }
    );
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);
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

const duplicateInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await GeneralInvoice.findById(id).populate([
      "company",
      "bank",
    ]);
    const pdfFileName = `invoice_${Date.now()}.pdf`;
    const invoiceNo = Date.now();
    const invoicePdfTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/generalInvoicePdf.ejs"),
      "utf-8"
    );
    const currency = getCurrencySymbol(invoice.bank?.currency);
    const invoiceParams = {
      logoUrl: `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`,
      companyName: invoice.company?.name,
      companyAddress: invoice.company?.address,
      companyPhone: invoice.company?.phone,
      companyEmail: invoice.company?.email,
      invoiceNo: invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      amountDue: Number(invoice.totalAmount).toFixed(2),
      onlinePayLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
      descriptions: invoice.descriptions,
      note: invoice.note,
      currency: currency,
      bankAccountName: invoice.bank?.beneficiary,
      bankAccountNo: invoice.bank?.accountNo,
      bankAccountSortCode: invoice.bank?.sortCode,
      isPaid: false,
      isPartial: false,
      paidAmount: 0,
      paidDate: undefined,
      qrcodeUrl: "",
      partialPaidIconUrl: `${process.env.BASE_URL}/images/Partial.png`,
      paidIconUrl: `${process.env.BASE_URL}/images/Paid.png`,
    };
    const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
    const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);

    const output = await htmlToPdf.generatePdf(
      {
        content: invoicePdfHtml,
      },
      { format: "A4" }
    );
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

    await GeneralInvoice.create({
      company: invoice.company._id,
      invoiceNo: invoiceNo,
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      issuedDate: invoice.issuedDate,
      dueDate: invoice.dueDate,
      bank: invoice.bank?._id,
      status: "pending",
      paidAmount: 0,
      totalAmount: invoice.totalAmount,
      descriptions: invoice.descriptions,
      note: invoice.note,
      pdf: pdfFileName,
    });
    res.json({
      status: true,
      msg: "Successfully duplicated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    let data = req.body;
    const pdfFileName = `invoice_${Date.now()}.pdf`;
    data["pdf"] = pdfFileName;
    if (data.bank == "") data.bank = null;
    let invoice = await GeneralInvoice.findById(id);
    if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
    }
    await invoice.update(data);
    invoice = await GeneralInvoice.findById(id).populate(["company", "bank"]);
    const invoicePdfTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/generalInvoicePdf.ejs"),
      "utf-8"
    );
    const currency = getCurrencySymbol(invoice.bank?.currency);
    const invoiceParams = {
      logoUrl: `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`,
      companyName: invoice.company?.name,
      companyAddress: invoice.company?.address,
      companyPhone: invoice.company?.phone,
      companyEmail: invoice.company?.email,
      invoiceNo: invoice.invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      amountDue: Number(invoice.totalAmount - invoice.paidAmount).toFixed(2),
      onlinePayLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
      descriptions: invoice.descriptions,
      note: invoice.note,
      currency: currency,
      bankAccountName: invoice.bank?.beneficiary,
      bankAccountNo: invoice.bank?.accountNo,
      bankAccountSortCode: invoice.bank?.sortCode,
      isPaid: invoice.status !== "pending" ? true : false,
      isPartial: invoice.status == "partial-paid" ? true : false,
      paidAmount: Number(invoice.paidAmount).toFixed(2),
      remainingAmount: (
        Number(invoice.totalAmount) - Number(invoice.paidAmount)
      ).toFixed(2),
      paidDate: moment(invoice.paidDate).format("DD/MM/YYYY HH:mm"),
      qrcodeUrl: invoice.qrcode
        ? `${process.env.BASE_URL}/uploads/qrcodes/${invoice.qrcode}`
        : "",
      partialPaidIconUrl: `${process.env.BASE_URL}/images/Partial.png`,
      paidIconUrl: `${process.env.BASE_URL}/images/Paid.png`,
    };
    const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
    const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);

    const output = await htmlToPdf.generatePdf(
      {
        content: invoicePdfHtml,
      },
      { format: "A4" }
    );
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);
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

const updatePaidStatus = async (req, res) => {
  try {
    const { id } = req.params;
    let invoice = await GeneralInvoice.findById(id).populate([
      "company",
      "bank",
    ]);
    if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
    }
    if (invoice.qrcode && fs.existsSync(`uploads/qrcodes/${invoice.qrcode}`)) {
      fs.unlinkSync(`uploads/qrcodes/${invoice.qrcode}`);
    }
    const pdfFileName = `invoice_${Date.now()}.pdf`;
    const qrcodeFileName = `qrcode_${Date.now()}.png`;
    await qrcode.toFile(
      `uploads/qrcodes/${qrcodeFileName}`,
      JSON.stringify({
        invoiceNo: invoice?.invoiceNo,
        companyName: invoice?.company?.name,
        clientName: invoice?.clientName,
        issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
        amount: Number(invoice?.totalAmount).toFixed(2),
        paidAmount: (
          Number(invoice?.totalAmount) - Number(invoice?.paidAmount)
        ).toFixed(2),
        paidDate: moment().format("DD/MM/YYYY"),
        linkToPdf: `${process.env.BASE_URL}/uploads/invoices/${pdfFileName}`,
      }).toString()
    );
    await invoice.update({
      paidAmount: invoice.totalAmount,
      paidDate: Date.now(),
      pdf: pdfFileName,
      qrcode: qrcodeFileName,
      status: "paid",
    });
    invoice = await GeneralInvoice.findById(id).populate(["company", "bank"]);
    const invoicePdfTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/generalInvoicePdf.ejs"),
      "utf-8"
    );
    const currency = getCurrencySymbol(invoice.bank?.currency);
    const invoiceParams = {
      logoUrl: `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`,
      companyName: invoice.company?.name,
      companyAddress: invoice.company?.address,
      companyPhone: invoice.company?.phone,
      companyEmail: invoice.company?.email,
      invoiceNo: invoice.invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      amountDue: Number(invoice.totalAmount - invoice.paidAmount).toFixed(2),
      onlinePayLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
      descriptions: invoice.descriptions,
      note: invoice.note,
      currency: currency,
      bankAccountName: invoice.bank?.beneficiary,
      bankAccountNo: invoice.bank?.accountNo,
      bankAccountSortCode: invoice.bank?.sortCode,
      isPaid: invoice.status !== "pending" ? true : false,
      isPartial: invoice.status == "partial-paid" ? true : false,
      paidAmount: Number(invoice.paidAmount).toFixed(2),
      remainingAmount: (
        Number(invoice.totalAmount) - Number(invoice.paidAmount)
      ).toFixed(2),
      paidDate: moment(invoice.paidDate).format("DD/MM/YYYY HH:mm"),
      qrcodeUrl: invoice.qrcode
        ? `${process.env.BASE_URL}/uploads/qrcodes/${invoice.qrcode}`
        : "",
      partialPaidIconUrl: `${process.env.BASE_URL}/images/Partial.png`,
      paidIconUrl: `${process.env.BASE_URL}/images/Paid.png`,
    };
    const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
    const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);

    const output = await htmlToPdf.generatePdf(
      {
        content: invoicePdfHtml,
      },
      { format: "A4" }
    );
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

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

const updatePartialPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount } = req.body;
    let invoice = await GeneralInvoice.findById(id);
    if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
    }
    if (invoice.qrcode && fs.existsSync(`uploads/qrcodes/${invoice.qrcode}`)) {
      fs.unlinkSync(`uploads/qrcodes/${invoice.qrcode}`);
    }
    const pdfFileName = `invoice_${Date.now()}.pdf`;
    const qrcodeFileName = `qrcode_${Date.now()}.png`;
    await qrcode.toFile(
      `uploads/qrcodes/${qrcodeFileName}`,
      JSON.stringify({
        invoiceNo: invoice.invoiceNo,
        companyName: invoice.company.name,
        clientName: invoice.clientName,
        issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
        amount: Number(invoice.totalAmount).toFixed(2),
        paidAmount: Number(amount).toFixed(2),
        paidDate: moment().format("DD/MM/YYYY"),
        linkToPdf: `${process.env.BASE_URL}/uploads/invoices/${pdfFileName}`,
      }).toString()
    );

    await invoice.update({
      paidAmount: Number(invoice.paidAmount) + Number(amount),
      paidDate: Date.now(),
      pdf: pdfFileName,
      qrcode: qrcodeFileName,
      status:
        Number(invoice.totalAmount) ==
        Number(invoice.paidAmount) + Number(amount)
          ? "paid"
          : "partial-paid",
    });

    invoice = await GeneralInvoice.findById(id).populate(["company", "bank"]);
    const invoicePdfTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/generalInvoicePdf.ejs"),
      "utf-8"
    );
    const currency = getCurrencySymbol(invoice.bank?.currency);
    const invoiceParams = {
      logoUrl: `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`,
      companyName: invoice.company?.name,
      companyAddress: invoice.company?.address,
      companyPhone: invoice.company?.phone,
      companyEmail: invoice.company?.email,
      invoiceNo: invoice.invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientPhone: invoice.clientPhone,
      clientEmail: invoice.clientEmail,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      amountDue: Number(invoice.totalAmount - invoice.paidAmount).toFixed(2),
      onlinePayLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
      descriptions: invoice.descriptions,
      note: invoice.note,
      currency: currency,
      bankAccountName: invoice.bank?.beneficiary,
      bankAccountNo: invoice.bank?.accountNo,
      bankAccountSortCode: invoice.bank?.sortCode,
      isPaid: invoice.status !== "pending" ? true : false,
      isPartial: invoice.status == "partial-paid" ? true : false,
      paidAmount: Number(invoice.paidAmount).toFixed(2),
      remainingAmount: (
        Number(invoice.totalAmount) - Number(invoice.paidAmount)
      ).toFixed(2),
      paidDate: moment(invoice.paidDate).format("DD/MM/YYYY HH:mm"),
      qrcodeUrl: invoice.qrcode
        ? `${process.env.BASE_URL}/uploads/qrcodes/${invoice.qrcode}`
        : "",
      partialPaidIconUrl: `${process.env.BASE_URL}/images/Partial.png`,
      paidIconUrl: `${process.env.BASE_URL}/images/Paid.png`,
    };
    const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
    const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);

    const output = await htmlToPdf.generatePdf(
      {
        content: invoicePdfHtml,
      },
      { format: "A4" }
    );
    fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);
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

const sendEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { email } = req.body;
    const invoice = await GeneralInvoice.findById(id).populate([
      "company",
      "bank",
    ]);
    const setting = await Setting.findOne();
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = invoice.company
      ? `${process.env.BASE_URL}/uploads/invoices/${invoice.company.logo}`
      : `${process.env.BASE_URL}/images/logo.png`;

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY != ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    let attachments = [
      {
        content: fs
          .readFileSync(`uploads/pdfs/${invoice.pdf}`)
          .toString("base64"),
        type: "application/pdf",
        filename: "invoice.pdf",
        disposition: "attachment",
      },
    ];

    const invoiceEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/invoiceEmail.ejs"),
      "utf-8"
    );

    const currency = getCurrencySymbol(invoice.bank?.currency);
    const invoiceParams = {
      logoUrl: logoUrl,
      clientName: invoice.clientName,
      invoiceNo: invoice.invoiceNo,
      issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
      dueDate: moment(invoice.dueDate).format("DD/MM/YYYY"),
      descriptions: invoice.descriptions,
      currency: currency,
      totalAmount: Number(invoice.totalAmount).toFixed(2),
      paymentLink: `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}`,
    };

    const compiledInvoiceEmailTemplate =
      handlebars.compile(invoiceEmailTemplate);
    const invoiceEmailHtml = compiledInvoiceEmailTemplate(invoiceParams);

    await sgMail.send({
      to: email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Your Invoice is currently pending payment.",
      html: invoiceEmailHtml,
      attachments: attachments,
    });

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

const sendSMS = async (req, res) => {
  try {
    const { id } = req.params;
    const { phone } = req.body;
    const invoice = await GeneralInvoice.findById(id).populate([
      "company",
      "bank",
    ]);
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

    const currency = getCurrencySymbol(invoice.bank?.currency);
    let content = "";
    content += `Dear ${invoice.clientName}\r\n\r\n`;
    content += `Kindly find attached the invoice, Please make the payment using the following link.\r\n\r\n`;
    content += `${process.env.BASE_URL}/invoice-payment?id=${invoice._id}\r\n\r\n`;
    content += `Invoice No: #${invoice.invoiceNo}\r\n`;
    content += `Invoice Date: ${moment(invoice.issuedDate).format(
      "DD/MM/YYY"
    )}\r\n`;
    content += `Description:\r\n`;
    for (let description of invoice.descriptions) {
      content += `  ${description.content} - £${description.amount}\r\n`;
    }
    content += `Due Date: ${moment(invoice.dueDate).format("DD/MM/YYYY")}\r\n`;
    content += `Amount Due: ${currency}${invoice.totalAmount}\r\n\r\n`;
    content += `Kindly note that if you are doing bank transfer then please ensure that you include the invoice number.\r\n\r\n`;
    if (invoice.bank?._id) {
      content += `Bank account details:\r\n`;
      content += `  Beneficiary Name: ${invoice.bank.beneficiary}\r\n`;
      content += `  Account No: ${invoice.bank.accountNo}\r\n`;
      content += `  Sort Code: ${invoice.bank.sortCode}\r\n\r\n`;
    }
    content += `Best regards\r\n`;
    content += `${invoice.company.name}\r\n\r\n`;
    content += `${process.env.BASE_URL}/uploads/pdfs/${invoice.pdf}`;

    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
      to: phone,
    });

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

const deleteInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await GeneralInvoice.findById(id);
    if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
      fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
    }
    await invoice.delete();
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
  fetchCompanies,
  fetchCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
  fetchBanks,
  fetchBankById,
  createBank,
  updateBank,
  deleteBank,
  fetchInvoices,
  fetchInvoiceById,
  createInvoice,
  duplicateInvoice,
  updateInvoice,
  updatePaidStatus,
  updatePartialPayment,
  sendEmail,
  sendSMS,
  deleteInvoice,
};
