const https = require("https");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const qrcode = require("qrcode");
const htmlToPdf = require("html-pdf-node");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const moment = require("moment");
const dvAxios = require("devergroup-request").default;
const axios = new dvAxios({
  autoUserAgent: true,
  axiosOpt: {
    timeout: 10000,
  },
});
const { checkUserBalance } = require("../../services/utility");
const FlightDestination = require("../../models/FlightDestination");
const FlightAirline = require("../../models/FlightAirline");
const FlightBooking = require("../../models/FlightBooking");
const User = require("../../models/User");
const Communication = require("../../models/Communication");
const ExchangeRate = require("../../models/ExchangeRate");
const IranAirCredential = require("../../models/IranAirCredential");
const Logo = require("../../models/Logo");
const IranAirBook = require("../../models/IranAirBook");
const IranAirCancellationFee = require("../../models/IranAirCancellationFee");
const GlobalFlightMargin = require("../../models/GlobalFlightMargin");
const AgentFlightMargin = require("../../models/AgentFlightMargin");
const GlobalBaggagePrice = require("../../models/GlobalBaggagePrice");
const AgentBaggagePrice = require("../../models/AgentBaggagePrice");
const BaggageWeight = require("../../models/BaggageWeight");
const Setting = require("../../models/Setting");
const TermsCondition = require("../../models/TermsCondition");
const IranAirStaff = require("../../models/IranAirStaff");
const countries = require("../../services/countries.json");
const CronController = require("../CronController");
const YasinExchangeRate = require("../../models/YasinExchangeRate");
const EmailReceipt = require("../../models/EmailReceipt");
const SMSReceipt = require("../../models/SMSReceipt");
const ActionLog = require("../../models/ActionLog");
const { iranAirAutoExchangeRateSchedule } = require("../../services/schedule");

handlebars.registerHelper("getPaxType", function (type) {
  switch (type) {
    case "ADT":
      return "Adult";
    case "CHD":
      return "Child";
    case "INF":
      return "Infant";
    case "SRC":
      return "Senior";
    case "YTH":
      return "Youth";
    default:
      return "Adult";
  }
});

const fetchDestinations = async (req, res) => {
  const { search } = req.query;
  const destinations = await FlightDestination.find({
    $or: [
      {
        name: new RegExp(search, "i"),
      },
      {
        airlineType: new RegExp(search, "i"),
      },
    ],
  }).sort({ airlineType: 1, name: 1 });
  res.json(destinations);
};

const fetchDestinationsByType = async (req, res) => {
  const { airlineType } = req.query;
  const destinations = await FlightDestination.find({
    airlineType: airlineType,
  }).sort({ name: 1 });
  res.json(destinations);
};

const createDestination = async (req, res) => {
  try {
    const destination = req.body;
    await FlightDestination.create(destination);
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

const updateDestination = async (req, res) => {
  try {
    const { id } = req.params;
    const destination = req.body;
    await FlightDestination.findByIdAndUpdate(id, destination);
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

const removeDestination = async (req, res) => {
  try {
    const { id } = req.params;
    await FlightDestination.findByIdAndDelete(id);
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

const fetchAirlines = async (req, res) => {
  const { search } = req.query;
  const airlines = await FlightAirline.find({
    $or: [
      {
        name: new RegExp(search, "i"),
      },
      {
        airlineType: new RegExp(search, "i"),
      },
    ],
  }).sort({ airlineType: 1, name: 1 });
  res.json(airlines);
};

const fetchAirlinesByType = async (req, res) => {
  const { airlineType } = req.query;
  const airlines = await FlightAirline.find({ airlineType }).sort({ name: 1 });
  res.json(airlines);
};

const createAirline = async (req, res) => {
  try {
    const airline = req.body;
    await FlightAirline.create(airline);
    res.json({
      status: true,
      msg: "Successfully crerated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateAirline = async (req, res) => {
  try {
    const { id } = req.params;
    const destination = req.body;
    await FlightAirline.findByIdAndUpdate(id, destination);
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

const removeAirline = async (req, res) => {
  try {
    const { id } = req.params;
    await FlightAirline.findByIdAndDelete(id);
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

const order = async (req, res) => {
  let data = req.body;
  const msg = await Communication.findById(data.msgId);
  await msg.update({
    text: JSON.stringify({ ...JSON.parse(msg.text), isConfirmed: true }),
  });
  delete data.msgId;
  const agent = await User.findById(data.agent);
  if (checkUserBalance(agent, data.totalPrice)) {
    await agent.update({
      credit: Number(agent.credit) - Number(data.totalPrice),
    });
    const staff = await User.findOne({
      role: "flight",
    });
    await FlightBooking.create(data);
    const order = await FlightBooking.findOne()
      .sort({ createdAt: -1 })
      .populate("airline");

    const communication = await Communication.create({
      sender: staff._id,
      receiver: agent._id,
      text: JSON.stringify({
        order: order._id,
        adults: order.adults,
        children: order.children,
        infants: order.infants,
        isUploaded: false,
        step: 3,
      }),
      attachments: [],
      type: "flight",
    });

    // Generating Order Receipt
    let qrcodeText = JSON.stringify({
      receiptNumber: order._id,
      agentName: agent.firstName + " " + agent.lastName,
      transactionAmount: order.totalPrice,
      date: order.createdAt,
    });
    let qrcodeFileName = `qrcode_${Date.now()}.png`;
    await qrcode.toFile(
      `uploads/qrcodes/${qrcodeFileName}`,
      qrcodeText.toString()
    );
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    const qrcodeUrl = `${process.env.BASE_URL}/uploads/qrcodes/${qrcodeFileName}`;
    const params = {
      logoUrl,
      qrcodeUrl,
      flightIcon: `${process.env.BASE_URL}/images/flight-suggest.png`,
      receiptId: order._id.toString(),
      corpName: agent.corpName,
      address: agent.address,
      city: agent.city,
      departureLogo: `${process.env.BASE_URL}/images/Departure.svg`,
      landingLogo: `${process.env.BASE_URL}/images/Landing.svg`,
      country: countries.find(
        (country) => country.abbreviation == agent.country
      ).name,
      createdAt: moment(order.createdAt).format("Do MMM YY"),
      from: order.from,
      to: order.to,
      departureDate: moment(order.departureDate).format("DD/MM/YYYY"),
      travelType: order.travelType == "one-way" ? "One way" : "Return",
      airline: order.airline.name,
      fromDepartureTime: moment(order.fromDepartureTime).format("HH:mm"),
      fromArrivalTime: moment(order.fromArrivalTime).format("HH:mm"),
      adults: order.adults,
      children: order.children,
      infants: order.infants,
      isRoundTrip: order.travelType == "one-way" ? false : true,
      returnDate: moment(order.returnDate).format("DD/MM/YYYY"),
      toDepartureTime: moment(order.toDepartureTime).format("HH:mm"),
      toArrivalTime: moment(order.toArrivalTime).format("HH:mm"),
      totalAmount: order.totalPrice,
    };
    const receiptTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/flightReceiptPdf.ejs"),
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

    await order.update({
      qrcode: qrcodeFileName,
      pdf: pdfFileName,
    });

    res.json({
      status: true,
      msg: communication,
    });
  } else {
    res.json({
      status: false,
      msg: "Your credit is unsufficient. Please charge your credit before proceeding this order.",
    });
  }
};

const passports = async (req, res) => {
  try {
    const data = req.body;
    let attachments = [];
    if (typeof req.files !== "undefined" && Object.keys(req.files).length > 0) {
      for (let attach of req.files.attachments) {
        if (attach.mimetype.includes("image")) {
          let filename = path.parse(attach.filename).name + "_1.jpg";
          await sharp(attach.path)
            .jpeg({ quality: 90 })
            .toFile(
              path.resolve(
                attach.destination,
                "../../uploads/message_file",
                filename
              )
            );
          if (fs.existsSync(attach.path)) {
            fs.unlinkSync(attach.path);
          }
          attachments.push(filename);
        } else {
          attachments.push(attach.filename);
        }
      }

      let msg = await Communication.findById(data.id);

      await msg.update({
        text: JSON.stringify({ ...JSON.parse(msg.text), isUploaded: true }),
        attachments: attachments,
      });

      msg = await Communication.findById(data.id);
      res.json({
        status: true,
        message: msg,
      });
    } else {
      res.json({
        status: false,
        msg: "Please upload passport photos.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchReceipts = async (req, res) => {
  const { userId, search, agent } = req.query;
  let query = { $and: [] };

  const user = await User.findById(userId);
  let receipts = [];
  if (
    user.role == "admin" ||
    user.role == "super_admin" ||
    user.role == "flight"
  ) {
    if (typeof agent !== "undefined") {
      query["$and"].push({
        agent: agent,
      });
    }
    query["$and"].push({
      $or: [
        {
          travelType: new RegExp(search, "i"),
        },
        {
          from: new RegExp(search, "i"),
        },
        {
          to: new RegExp(search, "i"),
        },
      ],
    });
    receipts = await FlightBooking.find(query)
      .sort({ createdAt: -1 })
      .populate(["agent", "staff", "airline"]);
  } else {
    receipts = await FlightBooking.find({
      $and: [
        {
          agent: userId,
        },
        {
          $or: [
            {
              travelType: new RegExp(search, "i"),
            },
            {
              from: new RegExp(search, "i"),
            },
            {
              to: new RegExp(search, "i"),
            },
          ],
        },
      ],
    })
      .sort({ createdAt: -1 })
      .populate(["agent", "staff", "airline"]);
  }
  res.json(receipts);
};

const createExchangeRate = async (req, res) => {
  try {
    const data = req.body;
    const alreadyExist = await ExchangeRate.find({
      targetCurrency: data.targetCurrency,
    }).count();
    if (alreadyExist) {
      res.json({
        status: false,
        msg: "The currency is already added.",
      });
    } else {
      await ExchangeRate.create(data);
      res.json({
        status: true,
        msg: "Successfully created.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchExchangeRates = async (req, res) => {
  const setting = await Setting.findOne();
  const exchangeRates = await ExchangeRate.find();
  res.json({
    isIranAirAutoExchangeRate: setting.IS_AIR_AUTO_EXCHANGE_RATE,
    exchangeRates,
  });
};

const fetchExchangeRate = async (req, res) => {
  const { id } = req.params;
  const data = await ExchangeRate.findById(id);
  res.json(data);
};

const updateAutoExchangeRate = async (req, res) => {
  try {
    const { status } = req.body;
    await Setting.findOneAndUpdate(null, {
      IS_AIR_AUTO_EXCHANGE_RATE: status,
    });
    if (status) {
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
      const eurRate = Number((data.rates.EUR / data.rates.GBP).toFixed(2));
      const cadRate = Number((data.rates.CAD / data.rates.GBP).toFixed(2));
      await ExchangeRate.deleteMany();
      await ExchangeRate.insertMany([
        {
          baseCurrency: "GBP",
          targetCurrency: "USD",
          rate: usdRate,
        },
        {
          baseCurrency: "GBP",
          targetCurrency: "CAD",
          rate: cadRate,
        },
        {
          baseCurrency: "GBP",
          targetCurrency: "EURO",
          rate: eurRate,
        },
      ]);
      iranAirAutoExchangeRateSchedule.start();
    } else {
      iranAirAutoExchangeRateSchedule.stop();
    }

    return res.json({
      status: true,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateExchangeRate = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const alreadyExist = await ExchangeRate.find({
      _id: {
        $ne: id,
      },
      targetCurrency: data.targetCurrency,
    }).count();

    if (alreadyExist) {
      res.json({
        status: false,
        msg: "The currency is already added.",
      });
    } else {
      await ExchangeRate.findByIdAndUpdate(id, data);
      res.json({
        status: true,
        msg: "Successfully updated",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const removeExchangeRate = async (req, res) => {
  try {
    const { id } = req.params;
    await ExchangeRate.findByIdAndDelete(id);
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

const fetchCredential = async (req, res) => {
  const credential = await IranAirCredential.findOne();
  res.json(credential);
};

const updateCredential = async (req, res) => {
  try {
    const data = req.body;
    if (
      data.statusRemaingTime == false ||
      data.statusRemaingTime == "undefined"
    ) {
      data.remainTime = 48;
    }

    const credential = await IranAirCredential.findOne();
    if (credential) {
      CronController.updateCronPeriod(data.remainTime);
      await credential.update(data);
      res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      CronController.updateCronPeriod(data.remainTime);
      await IranAirCredential.create(data);
      res.json({
        status: true,
        msg: "Successfully created",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchCancellationFees = async (req, res) => {
  const { group } = req.query;
  const cancellationFees = await IranAirCancellationFee.find({
    group: group,
  }).populate(["group"]);
  return res.json(cancellationFees);
};

const fetchCancellationFee = async (req, res) => {
  const { id } = req.params;
  const cancellationFee = await IranAirCancellationFee.findById(id).populate([
    "group",
  ]);
  return res.json(cancellationFee);
};

const createCancellationFee = async (req, res) => {
  try {
    const body = req.body;
    const cnt = await IranAirCancellationFee.find({
      group: body.group,
      currency: body.currency,
    }).count();
    if (!cnt) {
      await IranAirCancellationFee.create(body);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The cancellation fee already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateCancellationFee = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;
    const cnt = await IranAirCancellationFee.find({
      _id: {
        $ne: id,
      },
      group: body.group,
      currency: body.currency,
    }).count();

    if (!cnt) {
      await IranAirCancellationFee.findByIdAndUpdate(id, body);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The cancellation fee already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const removeCancellationFee = async (req, res) => {
  try {
    const { id } = req.params;
    await IranAirCancellationFee.findByIdAndDelete(id);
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

const fetchBookings = async (req, res) => {
  const { by, status } = req.query;
  let bookings, margins, baggageMargins;
  if (by == "global") {
    bookings = await IranAirBook.find({ by: by, status: status }).sort({
      paidAt: -1,
    });
    margins = await GlobalFlightMargin.find();
    baggageMargins = await GlobalBaggagePrice.find();
    let irrRates = await YasinExchangeRate.find();
    res.json({
      irrRates: irrRates,
      margins: margins,
      baggageMargins: baggageMargins,
      bookings: bookings,
    });
  } else {
    const { userId } = req.query;
    const user = await User.findById(userId);
    if (user.role == "agent") {
      bookings = await IranAirBook.find({
        by: by,
        agent: user._id,
        status: status,
      })
        .sort({ paidAt: -1, createdAt: -1 })
        .populate([
          {
            path: "agent",
            populate: {
              path: "group",
            },
          },
        ]);
    } else {
      bookings = await IranAirBook.find({
        by: by,
        status: status,
      })
        .sort({ paidAt: -1, createdAt: -1 })
        .populate([
          {
            path: "agent",
            populate: {
              path: "group",
            },
          },
        ]);
    }

    let irrRates = await YasinExchangeRate.find();
    let exchangeRates = await ExchangeRate.find();
    margins = await AgentFlightMargin.find();
    baggageMargins = await AgentBaggagePrice.find();
    const credential = await IranAirCredential.findOne();
    res.json({
      irrRates: irrRates,
      exchangeRates: exchangeRates,
      margins: margins,
      baggageMargins: baggageMargins,
      bookings: bookings,
      remaingTime: credential.remainTime,
    });
  }
};

const fetchBookingsForStaff = async (req, res) => {
  const { by, userId, status } = req.query;
  let bookings, margins, baggageMargins;
  const cnt = await IranAirStaff.find({ user: userId }).count();
  if (cnt > 1) {
    bookings = await IranAirBook.find({
      by: by,
      status: status,
      isPaid: true,
    }).sort({
      paidAt: -1,
    });
  } else {
    const staff = await IranAirStaff.findOne({ user: userId });
    if (staff.type == "ir") {
      bookings = await IranAirBook.find({
        by: by,
        status: status,
        accountLoginState: "IR",
        isPaid: true,
      }).sort({
        paidAt: -1,
      });
    } else {
      bookings = await IranAirBook.find({
        by: by,
        status: status,
        accountLoginState: "UK",
        isPaid: true,
      }).sort({
        paidAt: -1,
      });
    }
  }
  let exchangeRates = await ExchangeRate.find();
  let irrRates = await YasinExchangeRate.find();
  margins = await GlobalFlightMargin.find();
  baggageMargins = await GlobalBaggagePrice.find();
  const credential = await IranAirCredential.findOne();

  res.json({
    irrRates: irrRates,
    exchangeRates: exchangeRates,
    margins: margins,
    baggageMargins: baggageMargins,
    bookings: bookings,
    remainingTime: credential.remainTime,
  });
};

const fetchAllBookingsByFlightNo = async (req, res) => {
  const { flightNo } = req.query;
  const bookings = await IranAirBook.find({
    status: "approve",
    flightNo: RegExp(flightNo, "i"),
  }).sort({ sort: -1 });
  return res.json(bookings);
};

const fetchBookingById = async (req, res) => {
  const { id } = req.params;
  const booking = await IranAirBook.findById(id).populate([
    {
      path: "agent",
      populate: {
        path: "group",
      },
    },
  ]);

  const credential = await IranAirCredential.findOne();

  const weights = await BaggageWeight.find();
  const flightGroupId = booking.agent.group._id;

  return res.json({
    remainTime: credential.remainTime,
    booking,
    weights,
  });
};

const globalSearch = async (req, res) => {
  try {
    const { pnr, firstName, lastName } = req.body;

    if (!pnr && !firstName && !lastName) {
      bookings = await IranAirBook.find({
        by: "global",
        status: "approve",
      }).sort({
        paidAt: -1,
      });
      let margins = await GlobalFlightMargin.find();
      let baggageMargins = await GlobalBaggagePrice.find();
      let irrRates = await YasinExchangeRate.find();
      res.json({
        irrRates: irrRates,
        margins: margins,
        baggageMargins: baggageMargins,
        bookings: bookings,
      });
    } else {
      let query = { status: "approve", by: "global" };
      if (pnr) query = { ...query, pnr: { $regex: pnr, $options: "i" } };
      if (firstName)
        query = {
          ...query,
          "data.passengers.0.firstName": { $regex: firstName, $options: "i" },
        };
      if (lastName)
        query = {
          ...query,
          "data.passengers.0.lastName": { $regex: lastName, $options: "i" },
        };

      const bookings = await IranAirBook.find(query).sort({ sort: -1 });
      let margins = await GlobalFlightMargin.find();
      let baggageMargins = await GlobalBaggagePrice.find();
      let irrRates = await YasinExchangeRate.find();
      return res.json({
        status: "true",
        irrRates: irrRates,
        margins: margins,
        baggageMargins: baggageMargins,
        bookings: bookings,
      });
    }
  } catch (err) {
    return {
      status: "false",
      err: err.message,
    };
  }
};

const agentSearch = async (req, res) => {
  try {
    const { pnr, firstName, lastName, userId } = req.body;
    let user = await User.findById(userId);

    if (!pnr && !firstName && !lastName) {
      let query = { by: "agent", status: "approve" };
      if (user.role == "agent") {
        query.agent = user._id;
      }
      bookings = await IranAirBook.find(query)
        .sort({
          paidAt: -1,
        })
        .populate({
          path: "agent",
          populate: {
            path: "group",
          },
        });

      let margins = await AgentFlightMargin.find();
      let baggageMargins = await AgentBaggagePrice.find();
      let irrRates = await YasinExchangeRate.find();
      res.json({
        irrRates: irrRates,
        margins: margins,
        baggageMargins: baggageMargins,
        bookings: bookings,
      });
    } else {
      let query = { status: "approve", by: "agent" };
      if (pnr) query = { ...query, pnr: { $regex: pnr, $options: "i" } };
      if (firstName)
        query = {
          ...query,
          "data.passengers.0.firstName": { $regex: firstName, $options: "i" },
        };
      if (lastName)
        query = {
          ...query,
          "data.passengers.0.lastName": { $regex: lastName, $options: "i" },
        };
      if (user.role == "agent") query.agent = user._id;

      const bookings = await IranAirBook.find(query)
        .sort({ sort: -1 })
        .populate("agent");
      let margins = await AgentFlightMargin.find();
      let baggageMargins = await AgentBaggagePrice.find();
      let irrRates = await YasinExchangeRate.find();
      return res.json({
        status: "true",
        irrRates: irrRates,
        margins: margins,
        baggageMargins: baggageMargins,
        bookings: bookings,
      });
    }
  } catch (err) {
    return {
      status: "false",
      err: err.message,
    };
  }
};

const delayBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { flightType, newDepartDate, note } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);

    let data = {
      ...booking[flightType],
      departDate: newDepartDate,
    };

    await booking.update({
      [flightType]: data,
      status: "delayed",
      note: note,
    });
    // send email & sms
    const setting = await Setting.findOne();
    const delayedIrFlightEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/delayedIrFlightEmail.ejs"),
      "utf-8"
    );

    if (booking.by === "agent") {
      // send email
      let delayedIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
        name: booking.agent.corpName,
        referenceNo: booking.referenceId,
        flightNo: data.flightNo,
        departCity: data.departCity,
        departCode: data.departCode,
        arrivalCity: data.arrivalCity,
        arrivalCode: data.arrivalCode,
        originalDepartDate: booking[flightType].departDate,
        newDepartDate: data.departDate,
        companyName: "IrFlight",
      };

      let compiledDelayedIrFlightEmailTemplate = handlebars.compile(
        delayedIrFlightEmailTemplate
      );
      let delayedIrFlightEmailHtml = compiledDelayedIrFlightEmailTemplate(
        delayedIrFlightEmailParams
      );
      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );
      await sgMail.send({
        to: booking.agent.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Important Flight Delay Update",
        html: delayedIrFlightEmailHtml,
      });

      delayedIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
        name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
        referenceNo: booking.referenceId,
        flightNo: data.flightNo,
        departCity: data.departCity,
        departCode: data.departCode,
        arrivalCity: data.arrivalCity,
        arrivalCode: data.arrivalCode,
        originalDepartDate: booking[flightType].departDate,
        newDepartDate: data.departDate,
        companyName: booking.agent.corpName,
      };

      delayedIrFlightEmailHtml = compiledDelayedIrFlightEmailTemplate(
        delayedIrFlightEmailParams
      );

      await sgMail.send({
        to: booking.passengerEmail
          ? booking.passengerEmail
          : booking.data.bookingContactInfo.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Important Flight Delay Update",
        html: delayedIrFlightEmailHtml,
      });

      // send sms
      const twilio = require("twilio")(
        setting !== null && setting.TWILIO_API_KEY !== ""
          ? setting.TWILIO_API_KEY
          : process.env.TWILIO_API_KEY,
        setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
          ? setting.TWILIO_API_SECRET_KEY
          : process.env.TWILIO_API_SECRET_KEY
      );
      let smsContent = `Flight Delay Update\r\n\r\n`;
      smsContent += `Dear ${booking.agent.corpName}\r\n\r\n`;
      smsContent += `Your flight schedule has changed.\r\n\r\n`;
      smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
      smsContent += ` Flight No: ${data.flightNo}\r\n`;
      smsContent += ` From: ${data.departCity} (${data.departCode})\r\n`;
      smsContent += ` To: ${data.arrivalCity} (${data.arrivalCode})\r\n`;
      smsContent += ` Original Departure: ${booking[flightType].departDate}\r\n`;
      smsContent += ` New Departure: ${data.departDate}\r\n\r\n`;
      smsContent += `${note}\r\n\r\n`;
      smsContent += `Apologies for any inconvenience.\r\n\r\n`;
      smsContent += `IrFlight`;

      await twilio.messages.create({
        body: smsContent,
        from: `+${
          setting !== null && setting.TWILIO_PHONE
            ? setting.TWILIO_PHONE
            : process.env.TWILIO_PHONE
        }`,
        to: `${booking.agent.phone}`,
      });

      return res.json({
        status: true,
        msg: "Successfully delayed.",
      });
    } else {
      let delayedIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/irflight.png`,
        name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
        referenceNo: booking.referenceId,
        flightNo: data.flightNo,
        departCity: data.departCity,
        departCode: data.departCode,
        arrivalCity: data.arrivalCity,
        arrivalCode: data.arrivalCode,
        originalDepartDate: booking[flightType].departDate,
        newDepartDate: data.departDate,
        companyName: "IrFlight",
      };

      let compiledDelayedIrFlightEmailTemplate = handlebars.compile(
        delayedIrFlightEmailTemplate
      );
      let delayedIrFlightEmailHtml = compiledDelayedIrFlightEmailTemplate(
        delayedIrFlightEmailParams
      );

      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );

      await sgMail.send({
        to: booking.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Important Flight Delay Update",
        html: delayedIrFlightEmailHtml,
      });

      const twilio = require("twilio")(
        setting !== null && setting.TWILIO_API_KEY !== ""
          ? setting.TWILIO_API_KEY
          : process.env.TWILIO_API_KEY,
        setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
          ? setting.TWILIO_API_SECRET_KEY
          : process.env.TWILIO_API_SECRET_KEY
      );
      let smsContent = `Flight Delay Update\r\n\r\n`;
      smsContent += `Dear ${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}\r\n\r\n`;
      smsContent += `Your flight schedule has changed.\r\n\r\n`;
      smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
      smsContent += ` Flight No: ${data.flightNo}\r\n`;
      smsContent += ` From: ${data.departCity} (${data.departCode})\r\n`;
      smsContent += ` To: ${data.arrivalCity} (${data.arrivalCode})\r\n`;
      smsContent += ` Original Departure: ${booking[flightType].departDate}\r\n`;
      smsContent += ` New Departure: ${data.departDate}\r\n\r\n`;
      smsContent += `${note}\r\n\r\n`;
      smsContent += `Apologies for any inconvenience.\r\n\r\n`;
      smsContent += `IrFlight`;

      await twilio.messages.create({
        body: smsContent,
        from: `+${
          setting !== null && setting.TWILIO_PHONE
            ? setting.TWILIO_PHONE
            : process.env.TWILIO_PHONE
        }`,
        to: `+${booking.phone}`,
      });

      return res.json({
        status: true,
        msg: "Successfully delayed.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { flightType, note } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);

    await booking.update({
      status: "cancelled",
      note: note,
    });

    const setting = await Setting.findOne();
    const cancelledIrFlightEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/cancelledIrFlightEmail.ejs"),
      "utf-8"
    );

    if (booking.by === "agent") {
      let cancelledIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
        name: booking.agent.corpName,
        referenceNo: booking.referenceId,
        flightNo: booking[flightType].flightNo,
        departCity: booking[flightType].departCity,
        departCode: booking[flightType].departCode,
        arrivalCity: booking[flightType].arrivalCity,
        arrivalCode: booking[flightType].arrivalCode,
        departDate: booking[flightType].departDate,
        companyName: "IrFlight",
      };
      let compiledCancelledIrFlightEmailTemplate = handlebars.compile(
        cancelledIrFlightEmailTemplate
      );
      let cancelledIrFlightEmailHtml = compiledCancelledIrFlightEmailTemplate(
        cancelledIrFlightEmailParams
      );
      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );
      await sgMail.send({
        to: booking.agent.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: `Flight Cancellation From ${booking[flightType].departCity} To ${booking[flightType].arrivalCity}: Important Information`,
        html: cancelledIrFlightEmailHtml,
      });

      cancelledIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
        name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
        referenceNo: booking.referenceId,
        flightNo: booking[flightType].flightNo,
        departCity: booking[flightType].departCity,
        departCode: booking[flightType].departCode,
        arrivalCity: booking[flightType].arrivalCity,
        arrivalCode: booking[flightType].arrivalCode,
        departDate: booking[flightType].departDate,
        companyName: booking.agent.corpName,
      };

      cancelledIrFlightEmailHtml = compiledCancelledIrFlightEmailTemplate(
        cancelledIrFlightEmailParams
      );

      await sgMail.send({
        to: booking.passengerEmail
          ? booking.passengerEmail
          : booking.data.bookingContactInfo.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: `Flight Cancellation From ${booking[flightType].departCity} To ${booking[flightType].arrivalCity}: Important Information`,
        html: cancelledIrFlightEmailHtml,
      });
      // send sms
      const twilio = require("twilio")(
        setting !== null && setting.TWILIO_API_KEY !== ""
          ? setting.TWILIO_API_KEY
          : process.env.TWILIO_API_KEY,
        setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
          ? setting.TWILIO_API_SECRET_KEY
          : process.env.TWILIO_API_SECRET_KEY
      );
      let smsContent = `Flight Cancellation: Important Info\r\n\r\n`;
      smsContent += `Dear ${booking.agent.corpName},\r\n\r\n`;
      smsContent += `Your upcoming flight is cancelled:\r\n\r\n`;
      smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
      smsContent += ` Flight No: ${booking[flightType].flightNo}\r\n`;
      smsContent += ` From: ${booking[flightType].departCity}\r\n`;
      smsContent += ` To: ${booking[flightType].arrivalCity}\r\n`;
      smsContent += ` Departure Date: ${booking[flightType].departDate}\r\n\r\n`;
      smsContent += `${note}\r\n\r\n`;
      smsContent += `We're sorry for the inconvenience. Contact your booking agency for rescheduling or refunds.\r\n\r\n`;
      smsContent += `Apologies, and thanks for your understanding.\r\n\r\n`;
      smsContent += `IrFlight`;

      await twilio.messages.create({
        body: smsContent,
        from: `+${
          setting !== null && setting.TWILIO_PHONE
            ? setting.TWILIO_PHONE
            : process.env.TWILIO_PHONE
        }`,
        to: `${booking.agent.phone}`,
      });

      return res.json({
        status: true,
        msg: "Successfully cancelled.",
      });
    } else {
      let cancelledIrFlightEmailParams = {
        logoUrl: `${process.env.BASE_URL}/images/irflight.png`,
        name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
        referenceNo: booking.referenceId,
        flightNo: booking[flightType].flightNo,
        departCity: booking[flightType].departCity,
        departCode: booking[flightType].departCode,
        arrivalCity: booking[flightType].arrivalCity,
        arrivalCode: booking[flightType].arrivalCode,
        departDate: booking[flightType].departDate,
        companyName: "IrFlight",
      };
      let compiledCancelledIrFlightEmailTemplate = handlebars.compile(
        cancelledIrFlightEmailTemplate
      );
      let cancelledIrFlightEmailHtml = compiledCancelledIrFlightEmailTemplate(
        cancelledIrFlightEmailParams
      );

      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );

      await sgMail.send({
        to: booking.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: `Flight Cancellation From ${booking[flightType].departCity} To ${booking[flightType].arrivalCity}: Important Information`,
        html: cancelledIrFlightEmailHtml,
      });

      // send sms
      const twilio = require("twilio")(
        setting !== null && setting.TWILIO_API_KEY !== ""
          ? setting.TWILIO_API_KEY
          : process.env.TWILIO_API_KEY,
        setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
          ? setting.TWILIO_API_SECRET_KEY
          : process.env.TWILIO_API_SECRET_KEY
      );
      let smsContent = `Flight Cancellation: Important Info\r\n\r\n`;
      smsContent += `Dear ${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName},\r\n\r\n`;
      smsContent += `Your upcoming flight is cancelled:\r\n\r\n`;
      smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
      smsContent += ` Flight No: ${booking[flightType].flightNo}\r\n`;
      smsContent += ` From: ${booking[flightType].departCity}\r\n`;
      smsContent += ` To: ${booking[flightType].arrivalCity}\r\n`;
      smsContent += ` Departure Date: ${booking[flightType].departDate}\r\n\r\n`;
      smsContent += `${note}\r\n\r\n`;
      smsContent += `We're sorry for the inconvenience. Contact your booking agency for rescheduling or refunds.\r\n\r\n`;
      smsContent += `Apologies, and thanks for your understanding.\r\n\r\n`;
      smsContent += `IrFlight`;

      await twilio.messages.create({
        body: smsContent,
        from: `+${
          setting !== null && setting.TWILIO_PHONE
            ? setting.TWILIO_PHONE
            : process.env.TWILIO_PHONE
        }`,
        to: `+${booking.phone}`,
      });

      return res.json({
        status: true,
        msg: "Successfully cancelled",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};
const cancelBookingOnHomares = async (cookie, pnr) => {
  return new Promise(async (resolve, reject) => {
    const { domain } = await IranAirCredential.findOne();
    const body = JSON.stringify({
      pnr,
      bookingVersion: 0,
    });
    const request = https.request(
      {
        host: domain,
        path: "/agent/bkgTimelimit/cancel",
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: domain,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "X-Requested-With": "XMLHttpRequest",
          Accept: "*/*",
        },
      },
      (response) => {
        const contentType = response.headers["content-type"];
        if (contentType.includes("application/json")) {
          let data = "";
          response.on("data", (chunk) => {
            data += chunk;
          });
          response.on("end", () => {
            const result = JSON.parse(data);
            if (result.success) {
              resolve({
                status: true,
              });
            } else {
              resolve({
                status: false,
                msg: result.message,
              });
            }
          });
        } else {
          resolve({
            status: false,
            msg: "The request is incorrect.",
          });
        }
      }
    );

    request.on("error", (err) => {
      resolve({
        status: false,
        msg: err.message,
      });
    });

    if (typeof body == "string" && body.length > 0) {
      request.end(body);
    } else {
      request.end(Buffer.from(body, "utf-8"));
    }
  });
};

const agentCancelBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { cookie, pnr } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);

    cancelBookingOnHomares(cookie, pnr).then(async (result, error) => {
      if (result.status) {
        if (booking)
          if (booking.by == "agent") {
            const fee = await IranAirCancellationFee.findOne({
              group: booking.agent.group,
              currency: booking.currency,
            });

            if (fee) {
              await User.findByIdAndUpdate(booking.agent._id, {
                $inc: {
                  credit: -Number(fee.price),
                },
              });
            }
          }
        await IranAirBook.findByIdAndUpdate(id, {
          status: "cancelled",
          note: "It is cancelled by agent.",
        });

        return res.json({
          status: true,
          msg: "Successfully cancelled.",
        });
      } else {
        return res.json({
          status: false,
          msg: result.msg,
        });
      }
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const refundBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount } = req.body;

    const booking = await IranAirBook.findByIdAndUpdate(id, {
      isRefunded: true,
    });
    await User.findByIdAndUpdate(booking.agent, {
      $inc: {
        credit: amount,
      },
    });

    return res.json({
      status: true,
      msg: "Successfully refunded.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const sendEmail = async (req, res) => {
  const { id, userId, email, note } = req.body;
  const book = await IranAirBook.findById(id);
  const user = await User.findById(userId);
  if (user.role == "agent") {
    if (!checkUserBalance(user, Number(user.costPerEmail))) {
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
  const setting = await Setting.findOne();
  const flightEmailTemplate = fs.readFileSync(
    path.join(__dirname, "../../templates/flightTicketEmail.ejs"),
    "utf-8"
  );
  const flightEmailParams = {
    logoUrl:
      user.role == "agent"
        ? `${process.env.BASE_URL}/uploads/avatars/${user.avatar}`
        : `${process.env.BASE_URL}/images/irflight.png`,
    companyName: user.role == "agent" ? user.corpName : "IrFlight",
    iranairUrl: `${process.env.BASE_URL}/images/iranair.png`,
    departFlightUrl: `${process.env.BASE_URL}/images/departflight.png`,
    arrivalFlightUrl: `${process.env.BASE_URL}/images/returnflight.png`,
    ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${book.ticket}`,
    isReturnWay: book.flightType === "RT" ? true : false,
    pnr: book.pnr,
    firstName: book.data.passengers[0].firstName,
    lastName: book.data.passengers[0].lastName,
    departFlightDepartCode: book.departFlight.departCode,
    departFlightDepartCity: book.departFlight.departCity,
    departFlightDepartDate: moment(
      book.departFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY"),
    departFlightDepartDateTime: moment(
      book.departFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm MMMM Do YYYY"),
    departFlightDepartTime: moment(
      book.departFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm"),
    departFlightArrivalCode: book.departFlight.arrivalCode,
    departFlightArrivalCity: book.departFlight.arrivalCity,
    departFlightArrivalDateTime: moment(
      book.departFlight.arrivalDate,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY"),
    departFlightArrivalTime: moment(
      book.departFlight.arrivalDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm"),
    departFlightDuration: book.departFlight.duration,
    departFlightIsExtraBaggage: book.departFlight.isExtraBaggage,
    departFlightNo: book.departFlight.flightNo,
    departFlightModel: book.departFlight.aircraftModel,
    departFlightCabinClass: book.departFlight.cabinClass,
    arrivalFlightDepartCode: book.arrivalFlight?.departCode,
    arrivalFlightDepartCity: book.arrivalFlight?.departCity,
    arrivalFlightDepartDate: moment(
      book.arrivalFlight?.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY"),
    arrivalFlightDepartDateTime: moment(
      book.arrivalFlight?.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm MMMM Do YYYY"),
    arrivalFlightDepartTime: moment(
      book.arrivalFlight?.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm"),
    arrivalFlightArrivalCode: book.arrivalFlight?.arrivalCode,
    arrivalFlightArrivalCity: book.arrivalFlight?.arrivalCity,
    arrivalFlightArrivalDateTime: moment(
      book.arrivalFlight?.arrivalDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm MMMM Do YYYY"),
    arrivalFlightArrivalTime: moment(
      book.arrivalFlight?.arrivalDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm"),
    arrivalFlightDuration: book.arrivalFlight?.duration,
    arrivalFlightIsExtraBaggage: book.arrivalFlight?.isExtraBaggage,
    arrivalFlightNo: book.arrivalFlight?.flightNo,
    arrivalFlightModel: book.arrivalFlight?.aircraftModel,
    arrivalFlightCabinClass: book.arrivalFlight?.cabinClass,
    departCheckInDateTimeStr: book.departCheckInDateTimeStr,
    arrivalCheckInDateTimeStr: book.arrivalCheckInDateTimeStr,
    adults: book.adults,
    childs: book.childs,
    infants: book.infants,
    isNote: note.trim() != "" ? true : false,
    note: note,
    paidDate: book.paidAt,
  };

  const compiledFlightEmailTemplate = handlebars.compile(flightEmailTemplate);
  const flightEmailHtml = compiledFlightEmailTemplate(flightEmailParams);
  sgMail.setApiKey(
    setting !== null && setting.SENDGRID_API_KEY !== ""
      ? setting.SENDGRID_API_KEY
      : process.env.SENDGRID_API_KEY
  );
  await sgMail.send({
    to: email,
    from:
      setting !== null && setting.SENDGRID_USER
        ? setting.SENDGRID_USER
        : process.env.SENDGRID_USER,
    subject: "Your Flight Booking Confirmed!",
    html: flightEmailHtml,
  });
  res.json({
    status: true,
    msg: "Successfully sent.",
  });
};

const sendSMS = async (req, res) => {
  const { id, userId, phone, note } = req.body;
  const booking = await IranAirBook.findById(id);
  const user = await User.findById(userId);
  if (user.role == "agent") {
    if (!checkUserBalance(user, Number(user.costPerSMS))) {
      return res.json({
        status: false,
        msg: "Your credit amount is too unsufficient to send SMS to the client.",
      });
    } else {
      await user.update({
        credit: Number(user.credit) - Number(user.costPerSMS),
      });
      await ActionLog.create({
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
  const setting = await Setting.findOne();
  const twilio = require("twilio")(
    setting !== null && setting.TWILIO_API_KEY !== ""
      ? setting.TWILIO_API_KEY
      : process.env.TWILIO_API_KEY,
    setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
      ? setting.TWILIO_API_SECRET_KEY
      : process.env.TWILIO_API_SECRET_KEY
  );

  let smsContent = ``;
  if (booking.flightType == "OW") {
    smsContent += `Your flight reservation has been sucessfully confirmed under PNR: ${
      booking.pnr
    }. Kindly be aware that your check-in time is scheduled for ${moment(
      booking.departCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY")} at ${moment(
      booking.departCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm")}.\r\n\r\n`;
    if (note.trim() != "") {
      smsContent += `${note}\r\n\r\n`;
    }
    smsContent += `You can download your ticket using the following link:\r\n\r\n`;
    smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
    smsContent += user.role == "agent" ? user.corpName : `IrFlight`;
  } else {
    smsContent += `We are pleased to inform you that your flight booking has been successfully confirmed with the PNR: ${booking.pnr}.\r\n\r\n`;
    smsContent += `Outbound flight details on ${moment(
      booking.departFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("DD/MM/YYYY")} at ${moment(
      booking.departFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm")}.\r\n`;
    smsContent += `Check-in time: ${moment(
      booking.departCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY")} at ${moment(
      booking.departCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm")}.\r\n\r\n`;
    smsContent += `Return flight details on ${moment(
      booking.arrivalFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("DD/MM/YYYY")} at ${moment(
      booking.arrivalFlight.departDate,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm")}.\r\n`;
    smsContent += `Check-in time: ${moment(
      booking.arrivalCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("MMMM Do YYYY")} at ${moment(
      booking.arrivalCheckInDateTimeStr,
      "DD/MM/YYYY HH:mm"
    ).format("HH:mm")}.\r\n\r\n`;
    if (note.trim() != "") {
      smsContent += `${note}\r\n\r\n`;
    }
    smsContent += `You can download your ticket using the following link:\r\n\r\n`;
    smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
    smsContent += user.role == "agent" ? user.corpName : `IrFlight`;
  }

  try {
    await twilio.messages.create({
      body: smsContent,
      from: `+${
        setting !== null && setting.TWILIO_PHONE
          ? setting.TWILIO_PHONE
          : process.env.TWILIO_PHONE
      }`,
      to: `+${phone}`,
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

const sendDelayEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, note } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);
    const setting = await Setting.findOne();
    const delayedIrFlightEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/delayedIrFlightEmail1.ejs"),
      "utf-8"
    );
    let delayedIrFlightEmailParams,
      compiledDelayedIrFlightEmailTemplate,
      delayedIrFlightEmailHtml;

    delayedIrFlightEmailParams = {
      logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
      name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
      referenceNo: booking.referenceId,
      isReturnWay: booking.flightType === "RT" ? true : false,
      departFlightNo: booking.departFlight.flightNo,
      departFlightDepartCity: booking.departFlight.departCity,
      departFlightDepartCode: booking.departFlight.departCode,
      departFlightArrivalCity: booking.departFlight.arrivalCity,
      departFlightArrivalCode: booking.departFlight.arrivalCode,
      departFlightDepartDate: booking.departFlight.departDate,
      arrivalFlightNo:
        booking.flightType === "RT" ? booking.arrivalFlight.flightNo : "",
      arrivalFlightDepartCity:
        booking.flightType === "RT" ? booking.arrivalFlight.departCity : "",
      arrivalFlightDepartCode:
        booking.flightType === "RT" ? booking.arrivalFlight.departCode : "",
      arrivalFlightArrivalCity:
        booking.flightType === "RT" ? booking.arrivalFlight.arrivalCity : "",
      arrivalFlightArrivalCode:
        booking.flightType === "RT" ? booking.arrivalFlight.arrivalCode : "",
      arrivalFlightDepartDate:
        booking.flightType === "RT" ? booking.arrivalFlight.departDate : "",
      note: note,
      companyName: booking.by === "agent" ? booking.agent.corpName : "IrFlight",
    };

    compiledDelayedIrFlightEmailTemplate = handlebars.compile(
      delayedIrFlightEmailTemplate
    );
    delayedIrFlightEmailHtml = compiledDelayedIrFlightEmailTemplate(
      delayedIrFlightEmailParams
    );

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );

    await sgMail.send({
      to: email,
      from:
        setting !== null && setting.SENDGRID_USER
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Important Flight Delay Update",
      html: delayedIrFlightEmailHtml,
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

const sendDelaySMS = async (req, res) => {
  try {
    const { id } = req.params;
    const { phone, note } = req.body;
    const booking = await IranAirBook.findById(id);
    const setting = await Setting.findOne();

    const twilio = require("twilio")(
      setting !== null && setting.TWILIO_API_KEY !== ""
        ? setting.TWILIO_API_KEY
        : process.env.TWILIO_API_KEY,
      setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
        ? setting.TWILIO_API_SECRET_KEY
        : process.env.TWILIO_API_SECRET_KEY
    );

    let smsContent = `Flight Delay Update\r\n\r\n`;
    smsContent += `Dear ${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}\r\n\r\n`;
    smsContent += `Your flight schedule has changed.\r\n\r\n`;
    smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
    smsContent += ` Departure Flight No: ${booking.departFlight.flightNo}\r\n`;
    smsContent += ` From: ${booking.departFlight.departCity} (${booking.departFlight.departCode})\r\n`;
    smsContent += ` To: ${booking.departFlight.arrivalCity} (${booking.departFlight.arrivalCode})\r\n`;
    smsContent += ` Departure Flight Depart Date: ${booking.departFlight.departDate}\r\n\r\n`;
    if (booking.flightType === "RT") {
      smsContent += ` Arrival Flight No: ${booking.arrivalFlight.flightNo}\r\n`;
      smsContent += ` From: ${booking.arrivalFlight.departCity} (${booking.arrivalFlight.departCode})\r\n`;
      smsContent += ` To: ${booking.arrivalFlight.arrivalCity} (${booking.arrivalFlight.arrivalCode})\r\n`;
      smsContent += ` Arrival Flight Depart Date: ${booking.arrivalFlight.departDate}\r\n\r\n`;
    }
    smsContent += `${note}\r\n\r\n`;
    smsContent += `Apologies for any inconvenience.\r\n\r\n`;
    smsContent += `${
      booking.by === "agent" ? booking.agent.corpName : "IrFlight"
    }`;

    await twilio.messages.create({
      body: smsContent,
      from: `+${
        setting !== null && setting.TWILIO_PHONE
          ? setting.TWILIO_PHONE
          : process.env.TWILIO_PHONE
      }`,
      to: phone,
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

const sendCancelEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, note } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);
    const setting = await Setting.findOne();
    const cancelledIrFlightEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/cancelledIrFlightEmail1.ejs"),
      "utf-8"
    );
    const cancelledIrFlightEmailParams = {
      logoUrl: `${process.env.BASE_URL}/images/iranair.png`,
      name: `${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}`,
      referenceNo: booking.referenceId,
      isReturnWay: booking.flightType === "RT" ? true : false,
      departFlightNo: booking.departFlight.flightNo,
      departFlightDepartCity: booking.departFlight.departCity,
      departFlightDepartCode: booking.departFlight.departCode,
      departFlightArrivalCity: booking.departFlight.arrivalCity,
      departFlightArrivalCode: booking.departFlight.arrivalCode,
      departFlightDepartDate: booking.departFlight.departDate,
      arrivalFlightNo:
        booking.flightType === "RT" ? booking.arrivalFlight.flightNo : "",
      arrivalFlightDepartCity:
        booking.flightType === "RT" ? booking.arrivalFlight.departCity : "",
      arrivalFlightDepartCode:
        booking.flightType === "RT" ? booking.arrivalFlight.departCode : "",
      arrivalFlightArrivalCity:
        booking.flightType === "RT" ? booking.arrivalFlight.arrivalCity : "",
      arrivalFlightArrivalCode:
        booking.flightType === "RT" ? booking.arrivalFlight.arrivalCode : "",
      arrivalFlightDepartDate:
        booking.flightType === "RT" ? booking.arrivalFlight.departDate : "",
      note: note,
      companyName: booking.by === "agent" ? booking.agent.corpName : "IrFlight",
    };

    const compiledCancelledIrFlightEmailTemplate = handlebars.compile(
      cancelledIrFlightEmailTemplate
    );
    const cancelledIrFlightEmailHtml = compiledCancelledIrFlightEmailTemplate(
      cancelledIrFlightEmailParams
    );

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    await sgMail.send({
      to: email,
      from:
        setting !== null && setting.SENDGRID_USER
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: `Flight Cancellation: Important Information`,
      html: cancelledIrFlightEmailHtml,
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

const sendCancelSMS = async (req, res) => {
  try {
    const { id } = req.params;
    const { phone, note } = req.body;
    const booking = await IranAirBook.findById(id).populate(["agent"]);
    const setting = await Setting.findOne();
    const twilio = require("twilio")(
      setting !== null && setting.TWILIO_API_KEY !== ""
        ? setting.TWILIO_API_KEY
        : process.env.TWILIO_API_KEY,
      setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
        ? setting.TWILIO_API_SECRET_KEY
        : process.env.TWILIO_API_SECRET_KEY
    );

    let smsContent = `Flight Cancellation: Important Info\r\n\r\n`;
    smsContent += `Dear ${booking.data.passengers[0].firstName} ${booking.data.passengers[0].lastName}\r\n\r\n`;
    smsContent += `Your upcoming flight is cancelled:\r\n\r\n`;
    smsContent += ` Booking Ref: ${booking.referenceId}\r\n`;
    smsContent += ` Departure Flight No: ${booking.departFlight.flightNo}\r\n`;
    smsContent += ` From: ${booking.departFlight.departCity}\r\n`;
    smsContent += ` To: ${booking.departFlight.arrivalCity}\r\n`;
    smsContent += ` Departure Date: ${booking.departFlight.departDate}\r\n\r\n`;
    if (booking.flightType === "RT") {
      smsContent += ` Arrival Flight No: ${booking.arrivalFlight.flightNo}\r\n`;
      smsContent += ` Arrival From: ${booking.arrivalFlight.departCity}\r\n`;
      smsContent += ` Arrival To: ${booking.arrivalFlight.arrivalCity}\r\n`;
      smsContent += ` Arrival Departure Date: ${booking.arrivalFlight.departDate}\r\n\r\n`;
    }
    smsContent += `${note}\r\n\r\n`;
    smsContent += `We're sorry for the inconvenience. Contact your booking agency for rescheduling or refunds.\r\n\r\n`;
    smsContent += `Apologies, and thanks for your understanding.\r\n\r\n`;
    smsContent += `${
      booking.by === "agent" ? booking.agent.corpName : "IrFlight"
    }`;

    await twilio.messages.create({
      body: smsContent,
      from: `+${
        setting !== null && setting.TWILIO_PHONE
          ? setting.TWILIO_PHONE
          : process.env.TWILIO_PHONE
      }`,
      to: phone,
    });

    return res.json({
      status: true,
      msg: "Successfully cancelled.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const moveArchive = async (req, res) => {
  try {
    const { id } = req.body;
    await IranAirBook.findByIdAndUpdate(id, { status: "archive" });
    res.json({
      status: true,
      msg: "Successfully moved.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const moveUnarchive = async (req, res) => {
  try {
    const { id } = req.body;
    await IranAirBook.findByIdAndUpdate(id, { status: "approve" });
    res.json({
      status: true,
      msg: "Successfully moved.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateTermsConditions = async (req, res) => {
  try {
    let terms = req.body;
    await TermsCondition.findOneAndUpdate(null, terms, {
      upsert: true,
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

const fetchTermsConditions = async (req, res) => {
  let terms = await TermsCondition.findOne(null);
  res.json(terms);
};

const updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    let body = req.body;
    if (req.file) {
      const booking = await IranAirBook.findById(id);
      if (booking.ticket && fs.existsSync(`uploads/pdfs/${booking.ticket}`)) {
        fs.unlinkSync(`uploads/pdfs/${booking.ticket}`);
      }
      body.ticket = req.file.filename;
    }
    await IranAirBook.findByIdAndUpdate(id, body);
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

module.exports = {
  fetchDestinations,
  fetchDestinationsByType,
  createDestination,
  updateDestination,
  removeDestination,
  fetchAirlines,
  fetchAirlinesByType,
  createAirline,
  updateAirline,
  removeAirline,
  order,
  passports,
  fetchReceipts,
  createExchangeRate,
  fetchExchangeRates,
  fetchExchangeRate,
  updateAutoExchangeRate,
  updateExchangeRate,
  removeExchangeRate,
  fetchCredential,
  updateCredential,
  // getRemainingTime,
  fetchCancellationFees,
  fetchCancellationFee,
  createCancellationFee,
  updateCancellationFee,
  removeCancellationFee,
  fetchBookings,
  fetchBookingsForStaff,
  fetchAllBookingsByFlightNo,
  fetchBookingById,
  globalSearch,
  agentSearch,
  delayBooking,
  cancelBooking,
  agentCancelBooking,
  refundBooking,
  sendEmail,
  sendSMS,
  sendDelayEmail,
  sendDelaySMS,
  sendCancelEmail,
  sendCancelSMS,
  moveArchive,
  moveUnarchive,
  updateTermsConditions,
  fetchTermsConditions,
  updateTicket,
};
