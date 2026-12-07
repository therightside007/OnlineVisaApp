const fs = require("fs");
const path = require("path");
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
const YasinAirBook = require("../../models/YasinAirBook");
const YasinExchangeRate = require("../../models/YasinExchangeRate");
const YasinMargin = require("../../models/YasinMargin");
const YasinAutoAssignment = require("../../models/YasinAutoAssignment");
const YasinCredential = require("../../models/YasinCredential");
const User = require("../../models/User");
const Setting = require("../../models/Setting");
const ActionLog = require("../../models/ActionLog");
const { yasinAutoExchangeRateSchedule } = require("../../services/schedule");

handlebars.registerHelper("flightDateFormat", function (datetime) {
  return moment(datetime, "HH:mm DD/MM/YYYY").format("DD/MM/YYYY");
});

handlebars.registerHelper("flightTimeFormat", function (datetime) {
  return moment(datetime, "HH:mm DD/MM/YYYY").format("HH:mm");
});

const fetchExchangeRates = async (req, res) => {
  const setting = await Setting.findOne();
  const exchangeRates = await YasinExchangeRate.find();

  return res.json({
    yasinAutoExchangeRate: setting.IS_YAS_AUTO_EXCHANGE_RATE,
    exchangeRates,
  });
};

const fetchExchangeRate = async (req, res) => {
  const { id } = req.params;
  let rate = await YasinExchangeRate.findById(id);
  return res.json(rate);
};

const fetchExchangeRateByCurrency = async (req, res) => {
  const { currency } = req.params;
  let rate = await YasinExchangeRate.findOne({
    baseCurrency: currency.toUpperCase(),
  });
  return res.json(rate.rate);
};

const createExchangeRate = async (req, res) => {
  try {
    const data = req.body;
    const isExist = await YasinExchangeRate.find({
      baseCurrency: data.baseCurrency,
    }).count();

    if (!isExist) {
      await YasinExchangeRate.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The exchange rate already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateAutoExchangeRate = async (req, res) => {
  try {
    const { status } = req.body;
    await Setting.findOneAndUpdate(null, {
      IS_YAS_AUTO_EXCHANGE_RATE: status,
    });

    if (status) {
      const setting = await Setting.findOne();
      const { data } = await axios.instance.get(
        "https://openexchangerates.org/api/latest.json",
        {
          params: {
            app_id: setting.EXCHANGE_RATE_API_KEY,
            base: "USD",
            symbols: "GBP,EUR,IRR,CAD",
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
          rate: cadRate,
        },
        {
          baseCurrency: "USD",
          targetCurrency: "IRR",
          rate: usdRate,
        },
      ]);
      yasinAutoExchangeRateSchedule.start();
    } else {
      yasinAutoExchangeRateSchedule.stop();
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
    const isExist = await YasinExchangeRate.find({
      _id: {
        $ne: id,
      },
      baseCurrency: data.baseCurrency,
    }).count();

    if (!isExist) {
      await YasinExchangeRate.findByIdAndUpdate(id, data);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The exchange rate already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const removeExchangeRate = async (req, res) => {
  try {
    const { id } = req.params;
    await YasinExchangeRate.findByIdAndDelete(id);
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

const fetchMargins = async (req, res) => {
  const margins = await YasinMargin.find().sort({
    travelType: -1,
    cabinType: -1,
  });

  return res.json(margins);
};

const fetchMargin = async (req, res) => {
  const { id } = req.params;
  const margin = await YasinMargin.findById(id);

  return res.json(margin);
};

const fetchMarginByCurrency = async (req, res) => {
  const { currency, cabinType } = req.params;
  const margin = await YasinMargin.findOne({
    currency,
    cabinType,
  });
  return res.json(margin);
};

const createMargin = async (req, res) => {
  try {
    const data = req.body;
    const isExist = await YasinMargin.find({
      travelType: data.travelType,
      cabinType: data.cabinType,
      currency: data.currency,
    }).count();

    if (!isExist) {
      const margin = await YasinMargin.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The margin already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateMargin = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const isExist = await YasinMargin.find({
      _id: { $ne: id },
      travelType: data.travelType,
      cabinType: data.cabinType,
      currency: data.currency,
    }).count();

    if (!isExist) {
      await YasinMargin.findByIdAndUpdate(id, data);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The margin already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const removeMargin = async (req, res) => {
  try {
    const { id } = req.params;
    await YasinMargin.findByIdAndDelete(id);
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
  const { userId, search, status } = req.query;
  const user = await User.findById(userId);
  let query = {
    $or: [
      {
        "passengers.firstName": RegExp(search, "i"),
      },
      {
        "passengers.lastName": RegExp(search, "i"),
      },
      {
        travelType: RegExp(search, "i"),
      },
      {
        "departFlight.airportId1TextBox": RegExp(search, "i"),
      },
      {
        "departFlight.airportId2TextBox": RegExp(search, "i"),
      },
      {
        "departFlight.flightNo": RegExp(search, "i"),
      },
      {
        totalPrice: isNaN(Number(search)) ? 0 : Number(search),
      },
      {
        cabinType: RegExp(search, "i"),
      },
    ],
  };
  if (status && status === "cancelled") {
    query.status = "cancelled";
  } else {
    query.status = {
      $ne: "cancelled",
    };
  }

  if (user.role === "agent") {
    query.agent = userId;
  } else if (user.role === "staff") {
    query.staff = userId;
  }

  let bookings = await YasinAirBook.find(query)
    .sort({ createdAt: -1 })
    .populate(["agent", "staff"]);
  return res.json(bookings);
};

const fetchBooking = async (req, res) => {
  const { id } = req.params;
  const booking = await YasinAirBook.findById(id);
  return res.json(booking);
};

const sendBookingEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, note } = req.body;
    const booking = await YasinAirBook.findById(id).populate(["agent"]);
    const setting = await Setting.findOne();
    const yasinEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/yasinTicketEmail.ejs"),
      "utf-8"
    );
    const yasinEmailParams = {
      logoUrl: booking.agent.avatar
        ? `${process.env.BASE_URL}/uploads/avatars/${booking.agent.avatar}`
        : `${process.env.BASE_URL}/images/logo.png`,
      pnr: booking.pnr,
      firstName: booking.passengers[0].firstName,
      lastName: booking.passengers[0].lastName,
      adultCount: booking.adultCount,
      childCount: booking.childCount,
      infantCount: booking.infantCount,
      isRoundTrip: booking.travelType === "GoReturn",
      cabinType: booking.cabinType,
      departFlightUrl: `${process.env.BASE_URL}/images/departflight.png`,
      departFlightDepartAirport: booking.departFlight.airportId1TextBox,
      departFlightDepartDateTime: moment(
        booking.departFlight.date + " " + booking.departFlight.departTime
      ).format("HH:mm DD/MM/YYYY"),
      departFlightArrivalAirport: booking.departFlight.airportId2TextBox,
      departFlightArrivalDateTime: moment(
        booking.departFlight.date + " " + booking.departFlight.arrivalTime
      ).format("HH:mm DD/MM/YYYY"),
      departFlightDuration: booking.departFlight.duration,
      departFlightNo: booking.departFlight.flightNo,
      departFlightCabinType: booking.departFlight.cabinTypeCode,
      departFlightImgUrl:
        "https://yasinbooking.com" + booking.departFlight.flightImg,
      arrivalFlightUrl: `${process.env.BASE_URL}/images/returnflight.png`,
      arrivalFlightDepartAirport:
        booking.travelType === "GoReturn"
          ? booking.arrivalFlight.airportId1TextBox
          : "",
      arrivalFlightDepartDateTime:
        booking.travelType === "GoReturn"
          ? moment(
              booking.arrivalFlight.date +
                " " +
                booking.arrivalFlight.departTime
            ).format("HH:mm DD/MM/YYYY")
          : "",
      arrivalFlightArrivalAirport:
        booking.travelType === "GoReturn"
          ? booking.arrivalFlight.airportId2TextBox
          : "",
      arrivalFlightArrivalDateTime:
        booking.travelType === "GoReturn"
          ? moment(
              booking.arrivalFlight.date +
                " " +
                booking.arrivalFlight.arrivalTime
            ).format("HH:mm DD/MM/YYYY")
          : "",
      arrivalFlightDuration:
        booking.travelType === "GoReturn" ? booking.arrivalFlight.duration : "",
      arrivalFlightNo:
        booking.travelType === "GoReturn" ? booking.arrivalFlight.flightNo : "",
      arrivalFlightCabinType:
        booking.travelType === "GoReturn"
          ? booking.arrivalFlight.cabinTypeCode
          : "",
      arrivalFlightImgUrl:
        booking.travelType === "GoReturn"
          ? "https://yasinbooking.com" + booking.arrivalFlight.flightImg
          : "",
      isNote: note.trim() !== "" ? true : false,
      ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${booking.tickets[0]}`,
      note: note,
    };

    const compiledYasinEmailTemplate = handlebars.compile(yasinEmailTemplate);
    const yasinEmailHtml = compiledYasinEmailTemplate(yasinEmailParams);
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
      html: yasinEmailHtml,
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

const getAirline = (data) => {
  if (data) {
    if (data.includes("FG.jpg")) {
      return "Aryana Air";
    } else {
      return "Mahan Air";
    }
  } else {
    return "";
  }
};

const sendBookingSms = async (req, res) => {
  const { id } = req.params;
  const { phone, note } = req.body;
  const booking = await YasinAirBook.findById(id).populate(["agent"]);
  const setting = await Setting.findOne();
  const twilio = require("twilio")(
    setting !== null && setting.TWILIO_API_KEY !== ""
      ? setting.TWILIO_API_KEY
      : process.env.TWILIO_API_KEY,
    setting !== null && setting.TWILIO_API_SECRET_KEY !== ""
      ? setting.TWILIO_API_SECRET_KEY
      : process.env.TWILIO_API_SECRET_KEY
  );

  let smsContent = `Dear ${booking.agent.firstName} ${booking.agent.lastName}\r\n\r\nYour flight booking is confirmed!\r\n\r\n`;
  smsContent +=
    booking.travelType === "OneWay"
      ? `Flight Details:\r\n`
      : `Departure Flight Details:\r\n`;
  smsContent += `  Airline: ${getAirline(booking.departFlight.flightImg)}\r\n`;
  smsContent += `  Cabin Type: ${booking.cabinType}\r\n`;
  smsContent += `  Flight Number: ${booking.departFlight.flightNo}\r\n`;
  smsContent += `  Departure Date: ${moment(booking.departFlight.date).format(
    "DD/MM/YYYY"
  )} at ${booking.departFlight.departTime}\r\n`;
  smsContent += `  Departure Airport: ${booking.departFlight.airportId1TextBox}\r\n`;
  smsContent += `  Arrival Airport: ${booking.departFlight.airportId2TextBox}\r\n\r\n`;
  if (booking.travelType === "GoReturn") {
    smsContent += `Return Flight Details:\r\n`;
    smsContent += `  Airline: ${getAirline(
      booking.arrivalFlight.flightImg
    )}\r\n`;
    smsContent += `  Cabin Type: ${booking.cabinType}\r\n`;
    smsContent += `  Flight Number: ${booking.arrivalFlight.flightNo}\r\n`;
    smsContent += `  Departure Date: ${moment(
      booking.arrivalFlight.date
    ).format("DD/MM/YYYY")} at ${booking.arrivalFlight.departTime}\r\n`;
    smsContent += `  Departure Airport: ${booking.arrivalFlight.airportId1TextBox}\r\n`;
    smsContent += `  Arrival Airport: ${booking.arrivalFlight.airportId2TextBox}\r\n\r\n`;
  }
  smsContent += `Booking Reference Number: ${booking.pnr}\r\n\r\n`;
  smsContent += `To access your e-ticket, click on the following link\r\n`;
  smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.tickets[0]}\r\n\r\n`;
  smsContent += `Please arrive at the airport at least 3 hours before your departure time.\r\n\r\n`;
  smsContent += `${booking.agent.corpName}`;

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

const updateBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;
    await YasinAirBook.findByIdAndUpdate(id, body);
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

const attachTicketToBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const booking = await YasinAirBook.findById(id);

    if (booking.tickets.length > 0) {
      for (let ticket of booking.tickets) {
        if (fs.existsSync(`uploads/pdfs/${ticket}`)) {
          fs.unlinkSync(`uploads/pdfs/${ticket}`);
        }
      }
    }

    const tickets = [];
    for (let ticket of req.files) {
      tickets.push(ticket.filename);
    }

    await YasinAirBook.findByIdAndUpdate(id, {
      status: "confirmed",
      tickets: tickets,
      isReadByAgent: false,
      isReadBySuperAdmin: false,
      isReadByAdmin: false,
    });

    return res.json({
      status: true,
      msg: "Successfully attached.",
    });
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
    const { reason } = req.body;
    const booking = await YasinAirBook.findById(id);
    const user = await User.findById(booking.agent);
    await user.update({
      credit: Number(user.credit) + Number(booking.totalPrice),
    });

    await ActionLog.create({
      agent: user._id,
      type: "CANCEL_YASINAIR",
      price: Number(booking.totalPrice),
      previousCredit: Number(user.credit),
      availableCredit: Number(user.credit) + Number(booking.totalPrice),
    });

    await booking.update({
      status: "cancelled",
      reason: reason,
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

const removeBooking = async (req, res) => {};

const fetchAutoAssignments = async (req, res) => {
  const assignments = await YasinAutoAssignment.find().populate(["staff"]);
  return res.json(assignments);
};

const fetchAutoAssignment = async (req, res) => {
  const { id } = req.params;
  const assignment = await YasinAutoAssignment.findById(id);
  return res.json(assignment);
};

const createAutoAssignment = async (req, res) => {
  try {
    const { staff, days, fromTime, toTime } = req.body;
    const isExist = await YasinAutoAssignment.find({
      days: {
        $in: days,
      },
      fromTime: {
        $lte: fromTime,
      },
      toTime: {
        $gte: fromTime,
      },
    }).count();

    if (!isExist) {
      await YasinAutoAssignment.create({
        staff,
        days,
        fromTime,
        toTime,
      });
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The period is already set, please try again.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateAutoAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const removeAutoAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    await YasinAutoAssignment.findByIdAndDelete(id);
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

const fetchAutoAssignStatus = async (req, res) => {
  const setting = await Setting.findOne();
  return res.json(setting.IS_YAS_AUTO_ASSIGNMENT);
};

const updateAutoAssignStatus = async (req, res) => {
  try {
    const { status } = req.body;
    await Setting.findOneAndUpdate(
      null,
      {
        IS_YAS_AUTO_ASSIGNMENT: status,
      },
      {
        upsert: true,
      }
    );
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

const fetchCredential = async (req, res) => {
  const credential = await YasinCredential.findOne();
  return res.json(credential);
};

const updateCredential = async (req, res) => {
  try {
    const data = req.body;
    const credential = await YasinCredential.findOne();
    if (credential) {
      await credential.update(data);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      await YasinCredential.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

module.exports = {
  fetchExchangeRates,
  fetchExchangeRate,
  fetchExchangeRateByCurrency,
  createExchangeRate,
  updateAutoExchangeRate,
  updateExchangeRate,
  removeExchangeRate,
  fetchMargins,
  fetchMargin,
  createMargin,
  updateMargin,
  removeMargin,
  fetchBookings,
  fetchBooking,
  fetchMarginByCurrency,
  sendBookingEmail,
  sendBookingSms,
  updateBooking,
  attachTicketToBooking,
  cancelBooking,
  removeBooking,
  fetchAutoAssignments,
  fetchAutoAssignment,
  createAutoAssignment,
  updateAutoAssignment,
  removeAutoAssignment,
  fetchAutoAssignStatus,
  updateAutoAssignStatus,
  fetchCredential,
  updateCredential,
};
