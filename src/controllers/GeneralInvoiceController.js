const fs = require("fs");
const path = require("path");
const moment = require("moment");
var htmlToPdf = require("html-pdf-node");
const handlebars = require("handlebars");
const qrcode = require("qrcode");
const sgMail = require("@sendgrid/mail");
const GeneralInvoice = require("../models/GeneralInvoice");
const GeneralInvoiceTransaction = require("../models/GeneralInvoiceTransaction");
const Setting = require("../models/Setting");
const Logo = require("../models/Logo");

handlebars.registerHelper("multiply", function (a, b) {
  return Number(a * b).toFixed(2);
});

handlebars.registerHelper("currencyFormat", function (a) {
  return Number(a).toFixed(2);
});

const getPaymentInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await GeneralInvoice.findById(id).populate([
      "company",
      "bank",
    ]);
    const setting = await Setting.findOne();
    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY
        ? setting.STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY
    );
    let paymentIntent;
    if (invoice.status == "paid") {
      paymentIntent = {
        client_secret: "",
      };
    } else if (invoice.status == "partial-paid") {
      paymentIntent = await stripe.paymentIntents.create({
        amount:
          (Number(invoice.totalAmount) - Number(invoice.paidAmount)) * 100,
        currency: "GBP",
        automatic_payment_methods: {
          enabled: true,
        },
      });
    } else {
      paymentIntent = await stripe.paymentIntents.create({
        amount: invoice.totalAmount * 100,
        currency: "GBP",
        automatic_payment_methods: {
          enabled: true,
        },
      });
    }

    res.json({
      status: true,
      invoice: invoice,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const process = async (req, res) => {
  try {
    const { id, orderNumber } = req.body;
    const cnt = await GeneralInvoiceTransaction.find({
      orderNo: orderNumber,
    }).count();

    if (cnt) {
      res.json({
        status: false,
        msg: "You have already proceed this invoice payment.",
      });
    } else {
      let invoice = await GeneralInvoice.findById(id).populate([
        "company",
        "bank",
      ]);
      if (invoice.pdf && fs.existsSync(`uploads/pdfs/${invoice.pdf}`)) {
        fs.unlinkSync(`uploads/pdfs/${invoice.pdf}`);
      }
      if (
        invoice.qrcode &&
        fs.existsSync(`uploads/qrcodes/${invoice.qrcode}`)
      ) {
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
          paidAmount: (
            Number(invoice.totalAmount) - Number(invoice.paidAmount)
          ).toFixed(2),
          paidDate: moment().format("DD/MM/YYYY"),
          linkToPdf: `${process.env.BASE_URL}/uploads/invoices/${pdfFileName}`,
        }).toString()
      );

      await invoice.update({
        paidAmount: invoice.totalAmount,
        pdf: pdfFileName,
        qrcode: qrcodeFileName,
        status: "paid",
        paidDate: Date.now(),
      });
      invoice = await GeneralInvoice.findById(id).populate(["company", "bank"]);
      const invoicePdfTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/generalInvoicePdf.ejs"),
        "utf-8"
      );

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

      await GeneralInvoiceTransaction.create({
        orderNo: orderNumber,
        invoice: invoice._id,
        amount: invoice.totalAmount,
      });

      res.json({
        status: true,
        invoice: invoice,
        msg: "Successfully processed.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  getPaymentInfo,
  process,
};
