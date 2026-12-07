const fs = require("fs");
const path = require("path");
const archiver = require("archiver");
const { exec } = require("child_process");
const moment = require("moment");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const dvAxios = require("devergroup-request").default;
const axios = new dvAxios({
  autoUserAgent: true,
  axiosOpt: {
    timeout: 10000,
  },
});
const cron = require("node-cron");
const ScheduledEmail = require("../models/ScheduledEmail");
const ScheduledSMS = require("../models/ScheduledSMS");
const Setting = require("../models/Setting");
const EmailReceipt = require("../models/EmailReceipt");
const SMSReceipt = require("../models/SMSReceipt");
const Logo = require("../models/Logo");
const Application = require("../models/Application");
const GlobalContact = require("../models/GlobalContact");
const GlobalCommunication = require("../models/GlobalCommunication");
const YasinAirBook = require("../models/YasinAirBook");
const IranAirBook = require("../models/IranAirBook");
const User = require("../models/User");
const ApplicationExchangeRate = require("../models/ApplicationExchangeRate");
const IranAirExchangeRate = require("../models/ExchangeRate");
const YasinExchangeRate = require("../models/YasinExchangeRate");
const IranAirCancellationFee = require("../models/IranAirCancellationFee");
const ActionLog = require("../models/ActionLog");
const countries = require("../services/countries.json");

const dbSchedule = () => {
  const files = fs.readdirSync("./backups/db");
  if (files.length >= 10) {
    fs.unlinkSync(`./backups/db/${files[0]}`);
    dbBackup();
  } else {
    dbBackup();
  }
};

const dbBackup = () => {
  const filename = moment().format("YYYY_MM_DD_HH_mm_ss") + ".gz";
  const command = `mongodump --db=visa_booking --archive=backups/db/${filename} --gzip`;
  exec(command, (err, stdout, stderr) => {
    console.log("backup db at " + moment().format("DD/MM/YYYY HH:mm:ss"));
  });
};

const assetSchedule = () => {
  const assets = fs.readdirSync("./backups/asset");
  if (assets.length >= 5) {
    fs.unlinkSync(`./backups/asset/${assets[0]}`);
    assetBackup();
  } else {
    assetBackup();
  }
};

const assetBackup = () => {
  const filename = moment().format("YYYY_MM_DD_HH_mm_ss") + ".zip";
  const output = fs.createWriteStream(`./backups/asset/${filename}`);
  const archive = archiver("zip", {
    zlib: { level: 9 },
  });
  output.on("close", () => {
    if (archive.pointer) {
      console.log(
        archive.pointer() +
          " total bytes at " +
          moment().format("DD/MM/YYYY HH:mm:ss")
      );
    }
  });

  output.on("error", (err) => {});
  output.on("end", () => {});
  archive.pipe(output);
  archive.directory("uploads/", false);
  archive.finalize();
};

const emailSchedule = async () => {
  const emails = await ScheduledEmail.find({
    scheduleAt: {
      $gte: moment().toDate(),
      $lt: moment().add(1, "h").toDate(),
    },
  }).populate([
    {
      path: "user",
    },
    {
      path: "application",
      populate: {
        path: "agent",
      },
    },
  ]);

  const setting = await Setting.findOne();
  const logo = await Logo.findOne({ type: "email" });
  sgMail.setApiKey(
    setting !== null && setting.SENDGRID_API_KEY !== ""
      ? setting.SENDGRID_API_KEY
      : process.env.SENDGRID_API_KEY
  );

  for (const email of emails) {
    if (email.user.role == "agent") {
      if (email.user.credit >= email.user.costPerEmail) {
        await email.user.update({
          credit: Number(email.user.credit) - Number(email.user.costPerEmail),
          balance: Number(email.user.balance) + Number(email.user.costPerEmail),
        });

        await ActionLog.create({
          agent: email.user._id,
          type: "SEND_EMAIL",
          price: -Number(email.user.costPerEmail),
          previousCredit: Number(email.user.credit),
          availableCredit: Number(email.user.credit) - Number(email.user.costPerEmail)
        })

        await EmailReceipt.create({
          agent: email.user._id,
          email: email.email,
          application: email.application._id,
          cost: email.user.costPerEmail,
        });
      }
    }

    let logoUrl = logo
      ? `https://irvisa.online/uploads/logos/${logo.image}`
      : `https://irvisa.online/images/logo.png`;
    if (email.application.by == "agent") {
      logoUrl = email.user.avatar
        ? `https://irvisa.online/uploads/avatars/${email.user.avatar}`
        : logoUrl;
    }

    let attachments = [];
    if (email.application.attaches.length > 0) {
      for (let attach of email.application.attaches) {
        attachments.push({
          content: fs
            .readFileSync(`uploads/attachments/${attach.file}`)
            .toString("base64"),
          type:
            attach.file.split(".").pop() == "pdf"
              ? "application/pdf"
              : "image/" + attach.file.split(".").pop(),
          filename:
            email.application.persons[0].firstName +
            "_" +
            email.application.persons[0].lastName +
            "." +
            attach.file.split(".").pop(),
          disposition: "attachment",
        });
      }
    }

    if (email.application.status == 1) {
      const approvedEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/approvedEmail.ejs")
      );
      let approvedParams = {};

      if (email.application.by == "agent") {
        approvedParams = {
          logoUrl: logoUrl,
          applicationId: email.application._id,
          note: email.application.noteByStaff,
          isAdminOrAgent: true,
          note1: email.note,
          contactUsLink: `mailto:${email.application.agent.email}`,
          agentCorpName: email.application.agent.corpName,
          address: email.application.agent.address,
          city: email.application.agent.city,
          country: countries.find(
            (country) => country.abbreviation == email.application.agent.country
          ).name,
        };
      } else {
        approvedParams = {
          logoUrl: logoUrl,
          applicationId: email.application._id,
          note: email.application.noteByStaff,
          isAdminOrAgent: true,
          note1: email.note,
          contactUsLink: `https://irvisa.online/contact-us`,
        };
      }

      const compiledApprovedEmailTemplate = handlebars.compile(
        approvedEmailTemplate
      );
      const approvedEmailHtml = compiledApprovedEmailTemplate(approvedParams);
      await sgMail.send({
        to: email.email,
        from:
          setting !== null && setting.SENDGRID_USER !== ""
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Your application has been approved.",
        html: approvedEmailHtml,
        attachments: attachments,
      });
    } else if (email.application.status == 2) {
      const declinedEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/declinedEmail.ejs")
      );
      let declinedParams = {};
      if (email.application.by == "agent") {
        declinedParams = {
          logoUrl: logoUrl,
          applicationId: email.application._id,
          note: email.application.noteByStaff,
          isAdminOrAgent: true,
          note1: email.note,
          contactUsLink: `mailto:${email.application.agent.email}`,
          agentCorpName: email.application.agent.corpName,
          address: email.application.agent.address,
          city: email.application.agent.city,
          country: countries.find(
            (country) => country.abbreviation == email.application.agent.country
          ).name,
        };
      } else {
        declinedParams = {
          logoUrl: logoUrl,
          applicationId: email.application._id,
          note: email.application.noteByStaff,
          isAdminOrAgent: true,
          note1: email.note,
          contactUsLink: `https://irvisa.online/contact-us`,
        };
      }

      const compiledDeclinedEmailTemplate = handlebars.compile(
        declinedEmailTemplate
      );
      const declinedEmailHtml = compiledDeclinedEmailTemplate(declinedParams);
      await sgMail.send({
        to: email.email,
        from:
          setting !== null && setting.SENDGRID_USER !== ""
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Your application has been declined.",
        html: declinedEmailHtml,
        attachments: attachments,
      });
    }
  }
};

const smsSchedule = async () => {
  const smses = await ScheduledSMS.find({
    scheduleAt: {
      $gte: moment().toDate(),
      $lt: moment().add(1, "h").toDate(),
    },
  }).populate([
    {
      path: "user",
    },
    {
      path: "application",
      populate: {
        path: "agent",
      },
    },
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

  for (const sms of smses) {
    if (sms.user.role == "agent") {
      if (sms.user.credit >= sms.user.costPerSMS) {
        await sms.user.update({
          credit: Number(sms.user.credit) - Number(sms.user.costPerSMS),
          balance: Number(sms.user.balance) + Number(sms.user.costPerSMS),
        });

        await ActionLog.create({
          agent: sms.user._id,
          type: "SEND_SMS",
          price: -Number(sms.user.costPerSMS),
          previousCredit: Number(sms.user.credit),
          availableCredit: Number(sms.user.credit) - Number(sms.user.costPerSMS)
        });
        
        await SMSReceipt.create({
          agent: sms.user._id,
          phone: sms.phone,
          application: sms.application._id,
          cost: sms.user.costPerSMS,
        });
      }
    }

    let links = "";
    for (let attach of sms.application.attaches) {
      links += `https://irvisa.online/uploads/attachments/${attach.file}\r\n`;
    }
    let content = "";

    if (sms.application.status == 1) {
      content += `Your visa application has been approved.\r\n\r\n`;
      content += `We are pleased to inform you that your visa application has been approved.\r\n\r\n`;
      content += `Please find attached a copy of the approved application form.\r\n\r\n`;
    } else if (sms.application.status == 2) {
      content += `Your visa application has been declined.\r\n\r\n`;
      content += `We are sorry to inform you that your visa application has been declined.\r\n\r\n`;
      content += `Please find attached a copy of the declined application form.\r\n\r\n`;
    }

    if (sms.application.by == "agent") {
      content += `*** ${sms.application.noteByStaff} ***\r\n`;
      content += `*** ${sms.note} ***\r\n\r\n`;
      content += `Thanks for your choosing our services.\r\n\r\n`;
      content += `Link of attachments\r\n`;
      content += `${links}\r\n\r\n`;
      content += `${sms.application.agent.corpName}\r\n`;
      content += `${sms.application.agent.address}\r\n`;
      content += `${sms.application.agent.city}\r\n`;
      content += `${
        countries.find(
          (country) => country.abbreviation == sms.application.agent.country
        ).name
      }`;
    } else {
      content += `*** ${sms.application.noteByStaff} ***\r\n`;
      content += `*** ${sms.note} ***\r\n\r\n`;
      content += `Thanks for your choosing our services.\r\n\r\n`;
      content += `Link of attachments\r\n`;
      content += `${links}\r\n\r\n`;
      content += `IrVisa.online`;
    }

    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
      to: `+${sms.phone}`,
    });
  }
};

const unPaidAppSchedule = async () => {
  const applications = await Application.find({
    status: 3,
    createdAt: {
      $gte: moment().subtract(5, "days"),
      $lt: moment().subtract(4, "days"),
    },
  });

  for (let application of applications) {
    if (
      application.persons[0]["personalPhoto"] &&
      fs.existsSync(
        `uploads/personal_photos/${application.persons[0]["personalPhoto"]}`
      )
    ) {
      fs.unlinkSync(
        `uploads/personal_photos/${application.persons[0]["personalPhoto"]}`
      );
    }
    if (
      application.persons[0]["passportPhoto"] &&
      fs.existsSync(
        `uploads/passport_photos/${application.persons[0]["passportPhoto"]}`
      )
    ) {
      fs.unlinkSync(
        `uploads/passport_photos/${application.persons[0]["passportPhoto"]}`
      );
    }
    if (
      application.persons[0]["residentialPermit"] &&
      fs.existsSync(
        `uploads/residential_permits/${application.persons[0]["residentialPermit"]}`
      )
    ) {
      fs.unlinkSync(
        `uploads/residential_permits/${application.persons[0]["residentialPermit"]}`
      );
    }
    if (
      application.persons[0]["extendedPassportSticker"] &&
      fs.existsSync(
        `uploads/extended_passport_stickers/${application.persons[0]["extendedPassportSticker"]}`
      )
    ) {
      fs.unlinkSync(
        `uploads/extended_passport_stickers/${application.persons[0]["extendedPassportSticker"]}`
      );
    }
    if (application.attaches.length > 0) {
      for (let attach of application.attaches) {
        if (fs.existsSync(`uploads/attachments/${attach.file}`)) {
          fs.unlinkSync(`uploads/attachments/${attach.file}`);
        }
      }
    }
    if (application.additionalDocuments.length > 0) {
      for (let document of application.additionalDocuments) {
        if (fs.existsSync(`uploads/documents/${document.file}`)) {
          fs.unlinkSync(`uploads/documents/${document.file}`);
        }
      }
    }
    await application.delete();
  }
};

const deleteEndedCommunicationSchedule = async () => {
  const contacts = await GlobalContact.find({
    isEnd: true,
    createdAt: {
      $gte: moment().subtract(30, "days"),
      $lt: moment().subtract(31, "days"),
    },
  });

  for (let contact of contacts) {
    let messages = await GlobalCommunication.find({ global: contact._id });
    for (let message of messages) {
      if (message.attachments.length > 0) {
        for (let attachment of message.attachments) {
          if (fs.existsSync(`uploads/message_file/${attachment}`)) {
            fs.unlinkSync(`uploads/message_file/${attachment}`);
          }
        }
        await message.delete();
      }
    }
    await contact.delete();
  }
};

const cancelUnpaidYasinBooking = async () => {
  const bookings = await YasinAirBook.find({
    status: "pending",
    createdAt: {
      $lte: moment().subtract(1, "hours"),
    },
  });

  for (let booking of bookings) {
    const user = await User.findById(booking.agent);
    await user.update({
      credit: Number(user.credit) + Number(booking.totalPrice),
    });

    await ActionLog.create({
      agent: user._id,
      type: "CANCEL_YASINAIR",
      price: Number(booking.totalPrice),
      previousCredit: Number(user.credit),
      availableCredit: Number(user.credit) + Number(booking.totalPrice)
    });

    await YasinAirBook.findByIdAndUpdate(booking._id, {
      reason: "Payment need to proceed in 60min after submitting a booking.",
      status: "cancelled",
    });
  }
};

const cancelUnpaidIranAirBooking = async (time) => {
  try {
    let bookings = await IranAirBook.find({
      status: "pending",
      isInTwoDays: false,
      createdAt: {
        $lte: moment().subtract(time, "h"),
      },
    }).populate("agent");

    for (let booking of bookings) {
      const fee = await IranAirCancellationFee.findOne({
        group: booking.agent.group,
        currency: booking.currency,
      });
      await User.findByIdAndUpdate(booking.agent._id, {
        $inc: {
          credit: -Number(fee.price),
        },
      });
      await IranAirBook.findByIdAndDelete(booking._id);
    }

    bookings = await IranAirBook.find({
      status: "pending",
      isInTwoDays: false,
      createdAt: {
        $lte: moment().subtract(2, "h"),
      },
    }).populate("agent");

    for (let booking of bookings) {
      const fee = await IranAirCancellationFee.findOne({
        group: booking.agent.group,
        currency: booking.currency,
      });
      await User.findByIdAndUpdate(booking.agent._id, {
        $inc: {
          credit: -Number(fee.price),
        },
      });
      await IranAirBook.findByIdAndDelete(booking._id);
    }
  } catch (err) {
    console.log(err);
  }
};

const visaAutoExchangeRateSchedule = cron.schedule(
  "0 0 0 * * *",
  async () => {
    const setting = await Setting.findOne();
    const { data } = await axios.instance.get(
      "https://openexchangerates.org/api/latest.json",
      {
        params: {
          app_id: setting.EXCHANGE_RATE_API_KEY,
          base: "USD",
          symbols: "GBP,EUR,CAD",
        },
      }
    );

    const usdRate = Number((1 / data.rates.GBP).toFixed(2));
    const cadRate = Number((data.rates.CAD / data.rates.GBP).toFixed(2));
    const eurRate = Number((data.rates.EUR / data.rates.GBP).toFixed(2));
    await ApplicationExchangeRate.deleteMany();
    await ApplicationExchangeRate.insertMany([
      {
        baseCurrency: "GBP",
        currency: "USD",
        rate: usdRate,
      },
      {
        baseCurrency: "GBP",
        currency: "CAD",
        rate: cadRate
      },
      {
        baseCurrency: "GBP",
        currency: "EURO",
        rate: eurRate,
      },
    ]);
  },
  {
    scheduled: false
  }
);

const iranAirAutoExchangeRateSchedule = cron.schedule(
  "0 0 0 * * *",
  async () => {
    const setting = await Setting.findOne();
    const { data } = await axios.instance.get(
      "https://openexchangerates.org/api/latest.json",
      {
        params: {
          app_id: setting.EXCHANGE_RATE_API_KEY,
          base: "USD",
          symbols: "GBP,EUR,CAD",
        },
      }
    );
    const usdRate = Number((1 / data.rates.GBP).toFixed(2));
    const cadRate = Number((data.rates.CAD / data.rates.GBP).toFixed(2));
    const eurRate = Number((data.rates.EUR / data.rates.GBP).toFixed(2));
    await IranAirExchangeRate.deleteMany();
    await IranAirExchangeRate.insertMany([
      {
        baseCurrency: "GBP",
        targetCurrency: "USD",
        rate: usdRate,
      },
      {
        baseCurrency: "GBP",
        targetCurrency: "CAD",
        rate: cadRate
      },
      {
        baseCurrency: "GBP",
        targetCurrency: "EURO",
        rate: eurRate,
      },
    ]);
  },
  {
    scheduled: false
  }
);

const yasinAutoExchangeRateSchedule = cron.schedule(
  "0 0 0 * * *",
  async () => {
    const setting = await Setting.findOne();
    const { data } = await axios.instance.get(
      "https://openexchangerates.org/api/latest.json",
      {
        params: {
          app_id: setting.EXCHANGE_RATE_API_KEY,
          base: "USD",
          symbols: "GBP,EUR,CAD,IRR",
        },
      }
    );

    const gbpRate = Number((data.rates.IRR / data.rates.GBP).toFixed(2));
    const eurRate = Number((data.rates.IRR / data.rates.EUR).toFixed(2));
    const cadRate = Number((data.rates.IRR / data.rates.CAD).toFixed(2));
    const usdRate = Number((data.rates.IRR / 1).toFixed(2));
    await YasinExchangeRate.deleteMany();
    await YasinExchangeRate.insertMany([
      {
        baseCurrency: "GBP",
        targetCurrency: "IRR",
        rate: gbpRate,
      },
      {
        baseCurrency: "EURO",
        targetCurrency: "IRR",
        rate: eurRate,
      },
      {
        baseCurrency: "CAD",
        targetCurrency: "IRR",
        rate: cadRate
      },
      {
        baseCurrency: "USD",
        targetCurrency: "IRR",
        rate: usdRate,
      },
    ]);
  },
  {
    scheduled: false
  }
);

module.exports = {
  dbSchedule,
  assetSchedule,
  emailSchedule,
  smsSchedule,
  unPaidAppSchedule,
  deleteEndedCommunicationSchedule,
  cancelUnpaidYasinBooking,
  cancelUnpaidIranAirBooking,
  visaAutoExchangeRateSchedule,
  iranAirAutoExchangeRateSchedule,
  yasinAutoExchangeRateSchedule,
};
