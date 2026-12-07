const fs = require("fs");
const path = require("path");
const moment = require("moment");
const htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const qrcode = require("qrcode");
const Logo = require("../models/Logo");
const AdminOnlinePayment = require("../models/AdminOnlinePayment");
const User = require("../models/User");

const getPaymentInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const paymentLink = await AdminOnlinePayment.findById(id).populate([
      "admin",
      "stripeAccount",
    ]);
    let paymentIntent;
    if (paymentLink.status == "paid") {
      paymentIntent = {
        client_secret: "",
      };
    } else {
      console.log(paymentLink.stripeAccount);
      const stripe = require("stripe")(paymentLink.stripeAccount.secretKey);
      paymentIntent = await stripe.paymentIntents.create({
        amount: paymentLink.amount * 100,
        currency: paymentLink.currency.toUpperCase(),
        automatic_payment_methods: {
          enabled: true,
        },
      });
    }

    return res.json({
      status: true,
      result: paymentLink,
      clientSecret: paymentIntent.client_secret,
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
    const paymentLink = await AdminOnlinePayment.findById(id).populate([
      "admin",
      "stripeAccount",
    ]);

    return res.json({
      status: true,
      result: paymentLink,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const getCurrencySymbol = (currency) => {
  switch (currency) {
    case "gbp":
      return "£";
    case "eur":
      return "€";
    case "usd":
      return "$";
    case "cad":
      return "C$";
  }
};

const process = async (req, res) => {
  try {
    const { id } = req.body;
    const invoice = await AdminOnlinePayment.findById(id).populate([
      "admin",
      "stripeAccount",
    ]);

    if (invoice.status !== "paid") {
      if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
        fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
      }
      if (
        invoice.qrCode &&
        fs.existsSync(`uploads/qrcodes/${invoice.qrCode}`)
      ) {
        fs.unlinkSync(`uploads/qrcodes/${invoice.qrCode}`);
      }

      const pdfFileName = `invoice_${Date.now()}.pdf`;
      const qrCodeFileName = `qrCode_${Date.now()}.png`;
      await qrcode.toFile(
        `uploads/qrcodes/${qrCodeFileName}`,
        JSON.stringify({
          invoiceNo: invoice.invoiceNo,
          companyName: "IrVisa",
          clientName: invoice.name,
          issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
          amount: Number(invoice.amount).toFixed(2),
          paidDate: moment().format("DD/MM/YYYY"),
          linkToPdf: `${process.env.BASE_URL}/uploads/invoices/${pdfFileName}`,
        })
      );

      await invoice.update({
        pdf: pdfFileName,
        qrCode: qrCodeFileName,
        invoiceNo: invoice.invoiceNo,
        paidDate: Date.now(),
        status: "paid",
      });
      invoice = await AdminOnlinePayment.findById(id).populate([
        "admin",
        "stripeAccount",
      ]);

      const logo = await Logo.findOne({ type: "user" });
      const logoUrl = logo
        ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
        : `${process.env.BASE_URL}/images/logo.png`;

      const invoicePdfTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/adminOnlinePaymentInvoicePdf.ejs"),
        "utf-8"
      );
      const invoiceParams = {
        logoUrl: logoUrl,
        companyName: "IrVisa",
        invoiceNo: invoice.invoiceNo,
        issuedDate: moment(invoice.issuedDate).format("DD/MM/YYYY"),
        clientName: invoice.name,
        clientPhone: invoice.phone,
        clientEmail: invoice.email,
        paidDate: moment(invoice.paidDate).format("DD/MM/YYYY"),
        amount: Number(invoice.amount).toFixed(2),
        currency: invoice.currency,
        currencySymbol: getCurrencySymbol(invoice.currency),
        qrCodeUrl: invoice.qrCode
          ? `${process.env.BASE_URL}/uploads/qrcodes/${invoice.qrCode}`
          : "",
        isPaid: invoice.status == "paid" ? true : false,
        paidIconUrl: `${process.env.BASE_URL}/images/Paid.png`,
      };
      const compiledInvoicePdfTemplate = handlebars.compile(invoicePdfTemplate);
      const invoicePdfHtml = compiledInvoicePdfTemplate(invoiceParams);
      const output = await htmlToPdf.generatePdf(
        {
          content: invoicePdfHtml,
        },
        {
          format: "A4",
        }
      );
      fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);
    }

    return res.json({
      status: true,
      invoice: invoice,
      msg: "Successfully processed.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  getPaymentInfo,
  fetchById,
  process,
};
