const https = require("https");
const dvAxios = require("devergroup-request").default;
const axios = new dvAxios({
  autoUserAgent: true,
  axiosOpt: {
    timeout: 10000,
  },
});
const fs = require("fs");
const path = require("path");
const moment = require("moment");
const qrcode = require("qrcode");
const htmlToPdf = require("html-pdf-node");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const { checkUserBalance } = require("../services/utility");
const IranAirCredential = require("../models/IranAirCredential");
const User = require("../models/User");
const GlobalFlightMargin = require("../models/GlobalFlightMargin");
const GlobalBaggagePrice = require("../models/GlobalBaggagePrice");
const AgentFlightMargin = require("../models/AgentFlightMargin");
const AgentBaggagePrice = require("../models/AgentBaggagePrice");
const BaggageWeight = require("../models/BaggageWeight");
const ExchangeRate = require("../models/ExchangeRate");
const IranAirBook = require("../models/IranAirBook");
const IranAirStaff = require("../models/IranAirStaff");
const Setting = require("../models/Setting");
const YasinExchangeRate = require("../models/YasinExchangeRate");
const ActionLog = require("../models/ActionLog");
const europeanCountries = require("../services/europeanCoutries.json");

handlebars.registerHelper("getIndex", function (index) {
  return index + 1;
});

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

handlebars.registerHelper(
  "getBaggageWeight",
  function (type, weights, accountType, flight) {
    if (accountType == "IR") {
      let weight = weights.find(
        (weight) =>
          weight.paxType == type &&
          weight.cabinClassCode == flight.cabinClassCode
      );

      return weight ? weight.IRBaggageWeight : 0;
    } else {
      let weight = weights.find(
        (weight) =>
          weight.paxType == type &&
          weight.cabinClassCode == flight.cabinClassCode
      );

      return weight ? weight.UKBaggageWeight : 0;
    }
  }
);

handlebars.registerHelper("formatDate", function (date) {
  return moment(date, "DD/MM/YYYY HH:mm").format("HH:mm ddd, MMM Do YYYY");
});

handlebars.registerHelper("getDepartureCityName", function (idx, flight) {
  if (idx == 0) {
    return flight.departCity;
  } else {
    return flight.arrivalCity;
  }
});

handlebars.registerHelper("getArrivalCityName", function (idx, flight) {
  if (idx == 0) {
    return flight.arrivalCity;
  } else {
    return flight.departCity;
  }
});

handlebars.registerHelper("getDepartureTerminal", function (idx, flight) {
  if (idx == 0) {
    return flight.departTerminal;
  } else {
    return flight.arrivalTerminal;
  }
});

handlebars.registerHelper("getArrivalTerminal", function (idx, flight) {
  if (idx == 0) {
    return flight.arrivalTerminal;
  } else {
    return flight.departTerminal;
  }
});

handlebars.registerHelper("getParentName", function (seqId, passengers) {
  let passenger = passengers.find((passenger) => passenger.sequence == seqId);
  return passenger.title + "." + passenger.lastName + " " + passenger.firstName;
});

handlebars.registerHelper("generateRandTicketNo", function () {
  return Date.now();
});

const login = async (req, res) => {
  try {
    const params = req.body;
    const { domain } = await IranAirCredential.findOne();

    await axios.post(`https://${domain}/agent/login`, params);
    const cookie = axios.cookieJar.getCookieStringSync(
      `https://${domain}/agent/home`
    );
    console.log(cookie);
    return res.json({
      status: true,
      cookie: cookie,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const init = async (req, res) => {
  try {
    let { cookie } = req.body;

    let ipAddr = req.headers["x-forwarded-for"];
    // ipAddr = "94.3.217.91"; // UK
    // ipAddr = '104.160.16.32'; // European
    // ipAddr = '100.42.240.5'; // Canada
    const {
      data: { countryCode },
    } = await axios.instance.get(`http://ip-api.com/json/${ipAddr}`);

    const code = countryCode;

    let currency = "GBP";
    if (code == "GB") {
      currency = "GBP";
    } else if (checkInEuropean(code)) {
      currency = "EURO";
    } else {
      currency = "USD";
    }

    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/home/init`,
      {},
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      const weights = await BaggageWeight.find().sort({ paxType: 1 });
      let rate = await ExchangeRate.findOne({ targetCurrency: currency });
      if (!rate)
        rate = await YasinExchangeRate.findOne({ baseCurrency: currency });

      const {
        email,
        mobileDialCode,
        mobile,
        telephoneDialCode,
        telephone,
        domain,
      } = await IranAirCredential.findOne();

      return res.json({
        status: true,
        result: data.result,
        currency,
        weights,
        rate,
        email,
        mobileDialCode,
        mobile,
        telephoneDialCode,
        telephone,
        domain,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const getRate = async (req, res) => {
  try {
    const { currency, loginAgent } = req.body;
    let rate;
    if (loginAgent === "IR") {
      rate = await YasinExchangeRate.findOne({ baseCurrency: currency });
    } else {
      rate = await ExchangeRate.findOne({ targetCurrency: currency });
    }
    return res.json({
      status: true,
      rate,
    });
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const getNotifications = async (req, res) => {
  try {
    const { cookie } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/notificationsManagement/getNotifications`,
      {
        notificationType: "SYSTEM_NOTIFICATION",
        publishTo: "AGENT_DASH",
      },
      {
        headers: {
          Cookie: cookie,
          Origin: domain,
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const searchByCode = async (req, res) => {
  try {
    let { cookie, codeType, code } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/encoderDecoder/searchByCode`,
      `code=${code}&codeType=${codeType}`,
      {
        headers: {
          Cookie: cookie,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: true,
        result: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const bookingInit = async (req, res) => {
  try {
    const { cookie } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/booking/init`,
      {},
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const getPNR = async (req, res) => {
  try {
    const { cookie } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/booking/getPNR`,
      {},
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const checkInEuropean = (code) => {
  const idx = europeanCountries.findIndex((country) => country.code == code);
  if (idx == -1) {
    return false;
  } else {
    return true;
  }
};

const search = async (req, res) => {
  try {
    let {
      cookie,
      params,
      type,
      currency,
      cabinClassCode,
      searchType,
      loginState,
    } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/availability/search`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      let margins = [],
        baggageMargins = [];
      if (type === "global") {
        margins = await GlobalFlightMargin.find({
          cabinClassCode,
          searchType,
          currency,
          userType: loginState === "UK" ? 1 : 2,
        });
        baggageMargins = await GlobalBaggagePrice.find({
          cabinClassCode,
          searchType,
          currency,
          userType: loginState === "UK" ? 1 : 2,
        });
      } else {
        const { agentId } = req.body;
        const agent = await User.findById(agentId);
        margins = await AgentFlightMargin.find({
          group: agent.group,
          searchType,
          currency,
          userType: loginState === "UK" ? 1 : 2,
        });
        baggageMargins = await AgentBaggagePrice.find({
          group: agent.group,
          searchType,
          currency,
          userType: loginState === "UK" ? 1 : 2,
        });
      }
      return res.json({
        status: true,
        result: data.result,
        margins,
        baggageMargins,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const priceQuote = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/availability/pricequote`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const lookBookStat = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/availability/lookbookstat`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const ancillarySearch = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/ancillaryAvailability/ancillarySearch`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const baggageDetails = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/ancillaryAvailability/baggageDetails`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const ssrDetails = async (req, res) => {
  try {
    const { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/ancillaryAvailability/ssrDetails`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const paymentDetails = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/payment/paymentDetails`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const currencyConversion = async (req, res) => {
  try {
    let { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/currencyConversion/convert`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const calculateTimeLimitTime = async (req, res) => {
  try {
    const { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/bkgTimelimit/calculateTimeLimitTime`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );

    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const createBooking = async (req, res) => {
  try {
    const data = req.body;
    const { domain } = await IranAirCredential.findOne();
    if (data.by == "global") {
      const pnr = data.pnr;
      let book = await IranAirBook.findOne({ pnr: pnr });
      if (!book) {
        book = await IranAirBook.create(data);
      }
      const setting = await Setting.findOne();
      const stripe = require("stripe")(
        setting !== null && setting.STRIPE_SECRET_KEY
          ? setting.STRIPE_SECRET_KEY
          : process.env.STRIPE_SECRET_KEY
      );
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.ceil(Number(book.totalAmount) * 100),
        currency: book.currency,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return res.json({
        status: true,
        result: book,
        clientSecret: paymentIntent.client_secret,
      });
    } else {
      const agent = await User.findById(data.agent);
      if (data.data.bookingPreference?.confirmed == true) {
        if (checkUserBalance(agent, Number(data.totalAmount))) {
          const credit = Number(agent.credit) - Number(data.totalAmount);
          const cookie = data.cookie;
          data.isPaid = true;
          delete data.cookie;

          const booking = await IranAirBook.create(data);
          const response = await axios.instance.post(
            `https://${domain}/agent/bookingcreation/create`,
            booking.data,
            {
              headers: {
                Cookie: cookie,
              },
            }
          );
          if (response.data.success) {
            const result = response.data.result;
            let departCheckInDateTimeStr =
              result?.flightSegments[0]?.checkInDateTimeStr;
            let arrivalCheckInDateTimeStr = "";
            if (booking.flightType == "RT") {
              arrivalCheckInDateTimeStr =
                result?.flightSegments[1]?.checkInDateTimeStr;
            }
            const referenceId = getReferenceId(8);
            const pdfFileName = `pdf_${Date.now()}.pdf`;
            const qrcodeFileName = `qrcode_${Date.now()}.png`;
            await qrcode.toFile(
              `uploads/qrcodes/${qrcodeFileName}`,
              JSON.stringify({
                pnr: booking.pnr,
                firstName: booking.data.passengers[0].firstName,
                lastName: booking.data.passengers[0].lastName,
                ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
              })
            );
            await generatePdf(
              req,
              res,
              domain,
              cookie,
              booking.pnr,
              booking,
              true,
              qrcodeFileName,
              pdfFileName
            );
            await booking.update({
              referenceId: referenceId,
              qrcode: qrcodeFileName,
              ticket: pdfFileName,
              departCheckInDateTimeStr: departCheckInDateTimeStr,
              arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
              status: "approve",
              isPaid: true,
              paidAt: Date.now(),
            });
            await agent.update({
              credit: credit,
            });
            console.log("BOOK_IRANAIR===========>");
            await ActionLog.create({
              agent: agent._id,
              type: "BOOK_IRANAIR",
              price: -Number(data.totalAmount),
              previousCredit: agent.credit,
              availableCredit: credit,
            });
            return res.json({
              status: true,
              result: booking,
            });
          } else {
            if (response.data.message === "Not enough agent credits") {
              return res.json({
                status: false,
                msg: "There is an issue with your booking. Please contact the administrator for assistance.",
              });
            } else {
              return res.json({
                status: false,
                msg: response.data.message,
              });
            }
          }
        } else {
          return res.json({
            status: false,
            msg: "Credit is insufficient.",
          });
        }
      } else {
        const cookie = data.cookie;
        data.isPaid = false;
        delete data.cookie;

        const booking = await IranAirBook.create(data);
        const response = await axios.instance.post(
          `https://${domain}/agent/bookingcreation/create`,
          booking.data,
          {
            headers: {
              Cookie: cookie,
            },
          }
        );
        if (response.data.success) {
          const result = response.data.result;
          let releaseTimeLimit = result?.releaseTimestampGMT;
          let departCheckInDateTimeStr =
            result?.flightSegments[0]?.checkInDateTimeStr;
          let arrivalCheckInDateTimeStr = "";
          if (booking.flightType == "RT") {
            arrivalCheckInDateTimeStr =
              result?.flightSegments[1]?.checkInDateTimeStr;
          }
          const referenceId = getReferenceId(8);
          const pdfFileName = `pdf_${Date.now()}.pdf`;
          const qrcodeFileName = `qrcode_${Date.now()}.png`;
          await qrcode.toFile(
            `uploads/qrcodes/${qrcodeFileName}`,
            JSON.stringify({
              pnr: booking.pnr,
              firstName: booking.data.passengers[0].firstName,
              lastName: booking.data.passengers[0].lastName,
              ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
            })
          );

          await generatePdf(
            req,
            res,
            domain,
            cookie,
            booking.pnr,
            booking,
            true,
            qrcodeFileName,
            pdfFileName
          );

          await booking.update({
            referenceId: referenceId,
            qrcode: qrcodeFileName,
            ticket: pdfFileName,
            departCheckInDateTimeStr: departCheckInDateTimeStr,
            arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
            releaseTimeLimit: releaseTimeLimit,
            status: "pending",
          });

          return res.json({
            status: true,
            result: booking,
          });
        } else {
          return res.json({
            status: false,
            msg: response.data.message,
          });
        }
      }
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const fetchBookings = async (req, res) => {
  try {
    books = await IranAirBook.find();
    res.json(books);
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const searchBookings = async (req, res) => {
  try {
    const { cookie, pnr } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/searchBookings/init`,
      {},
      {
        headers: {
          Cookie: cookie,
          Origin: `https://${domain}`,
          Referer: `https://${domain}/agent/searchBookings?pnr=${pnr}`,
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const repriceBooking = async (req, res) => {
  try {
    const { cookie, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/bkgTimelimit/reprice`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return res.json({
        status: true,
        result: data.result,
      });
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const bkgTimelimitBooking = async (req, res) => {
  try {
    const { cookie, agent, params } = req.body;
    const { domain } = await IranAirCredential.findOne();
    const booking = await IranAirBook.findOne({ pnr: params.pnr });
    const user = await User.findById(agent);
    if (checkUserBalance(user, Number(booking.totalAmount))) {
      const credit = Number(user.credit) - Number(booking.totalAmount);
      const { data } = await axios.instance.post(
        `https://${domain}/agent/bkgTimelimit/confirm`,
        params,
        {
          headers: {
            Cookie: cookie,
          },
        }
      );
      if (data.success) {
        const pdfFileName = `pdf_${Date.now()}.pdf`;
        const qrcodeFileName = `qrcode_${Date.now()}.png`;
        await qrcode.toFile(
          `uploads/qrcodes/${qrcodeFileName}`,
          JSON.stringify({
            pnr: booking.pnr,
            firstName: booking.data.passengers[0].firstName,
            lastName: booking.data.passengers[0].lastName,
            ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
          })
        );
        await generatePdf(
          req,
          res,
          domain,
          cookie,
          booking.pnr,
          booking,
          true,
          qrcodeFileName,
          pdfFileName
        );
        await booking.update({
          qrcode: qrcodeFileName,
          ticket: pdfFileName,
          status: "approve",
          isPaid: true,
          paidAt: Date.now(),
        });
        await user.update({
          credit: credit,
        });
        return res.json({
          status: true,
          result: booking,
        });
      } else {
        return res.json({
          status: false,
          msg: data.message,
        });
      }
    } else {
      return res.json({
        status: false,
        msg: "Credit is unsufficient.",
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const globalConfirmBooking = async (req, res) => {
  try {
    const { cookie, pnr, orderNumber } = req.body;
    const cnt = await IranAirBook.find({
      orderNumber: orderNumber,
    }).count();
    const { domain } = await IranAirCredential.findOne();

    if (cnt) {
      let booking = await IranAirBook.findOne({ pnr: pnr });
      res.json({
        status: true,
        result: booking,
        msg: "You have already proceed this book.",
      });
    } else {
      let booking = await IranAirBook.findOne({ pnr: pnr });
      let amountToPay = Number(
        booking.data.bookingPaymentInfo.onAccountPayment.amount
      );
      let balance = await getAgentBalance(cookie);
      if (balance > amountToPay) {
        const { data } = await axios.instance.post(
          `https://${domain}/agent/bookingcreation/create`,
          booking.data,
          {
            headers: {
              Cookie: cookie,
            },
          }
        );
        if (data.success) {
          let departCheckInDateTimeStr =
            data.result.flightSegments[0].checkInDateTimeStr;
          let arrivalCheckInDateTimeStr = "";
          if (booking.flightType === "RT") {
            arrivalCheckInDateTimeStr =
              data.result.flightSegments[1]?.checkInDateTimeStr;
          }

          const referenceId = getReferenceId(8);
          const pdfFileName = `pdf_${Date.now()}.pdf`;
          const qrcodeFileName = `qrcode_${Date.now()}.png`;
          await qrcode.toFile(
            `uploads/qrcodes/${qrcodeFileName}`,
            JSON.stringify({
              pnr: booking.pnr,
              firstName: booking.data.passengers[0].firstName,
              lastName: booking.data.passengers[0].lastName,
              ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
            })
          );

          await generatePdf(
            req,
            res,
            domain,
            cookie,
            booking.pnr,
            booking,
            false,
            qrcodeFileName,
            pdfFileName
          );

          await booking.update({
            referenceId: referenceId,
            qrcode: qrcodeFileName,
            ticket: pdfFileName,
            orderNumber: orderNumber,
            departCheckInDateTimeStr: departCheckInDateTimeStr,
            arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
            status: "approve",
            isPaid: true,
            paidAt: Date.now(),
          });

          booking = await IranAirBook.findOne({ pnr: pnr });

          const setting = await Setting.findOne();
          const flightEmailTemplate = fs.readFileSync(
            path.join(__dirname, "../templates/flightTicketEmail.ejs"),
            "utf-8"
          );
          const flightEmailParams = {
            logoUrl: `${process.env.BASE_URL}/images/irflight.png`,
            iranairUrl: `${process.env.BASE_URL}/images/iranair.png`,
            departFlightUrl: `${process.env.BASE_URL}/images/departflight.png`,
            arrivalFlightUrl: `${process.env.BASE_URL}/images/returnflight.png`,
            ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}`,
            isReturnWay: booking.flightType === "RT" ? true : false,
            pnr: booking.pnr,
            firstName: booking.data.passengers[0].firstName,
            lastName: booking.data.passengers[0].lastName,
            departFlightDepartCode: booking.departFlight.departCode,
            departFlightDepartCity: booking.departFlight.departCity,
            departFlightDepartDate: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY"),
            departFlightDepartDateTime: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            departFlightDepartTime: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            departFlightArrivalCode: booking.departFlight.arrivalCode,
            departFlightArrivalCity: booking.departFlight.arrivalCity,
            departFlightArrivalDateTime: moment(
              booking.departFlight.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            departFlightArrivalTime: moment(
              booking.departFlight.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            departFlightDuration: booking.departFlight.duration,
            departExtraBaggages: booking.extraBaggagePrices.filter(
              (baggage) => baggage.type == "OW"
            ).length,
            departSpecialService: booking.wheelchairs[0].departWheelchair,
            departFlightNo: booking.departFlight.flightNo,
            departFlightModel: booking.departFlight.aircraftModel,
            departFlightCabinClass: booking.departFlight.cabinClass,
            arrivalFlightDepartCode: booking.arrivalFlight?.departCode,
            arrivalFlightDepartCity: booking.arrivalFlight?.departCity,
            arrivalFlightDepartDate: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY"),
            arrivalFlightDepartDateTime: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            arrivalFlightDepartTime: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            arrivalFlightArrivalCode: booking.arrivalFlight?.arrivalCode,
            arrivalFlightArrivalCity: booking.arrivalFlight?.arrivalCity,
            arrivalFlightArrivalDateTime: moment(
              booking.arrivalFlight?.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            arrivalFlightArrivalTime: moment(
              booking.arrivalFlight?.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            arrivalFlightDuration: booking.arrivalFlight?.duration,
            arrivalExtraBaggages: booking.extraBaggagePrices.filter(
              (baggage) => baggage.type == "RT"
            ).length,
            arrivalSpecialService: booking.wheelchairs[0].returnWheelchair,
            arrivalFlightNo: booking.arrivalFlight?.flightNo,
            arrivalFlightModel: booking.arrivalFlight?.aircraftModel,
            arrivalFlightCabinClass: booking.arrivalFlight?.cabinClass,
            departCheckInDateTimeStr: departCheckInDateTimeStr,
            arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
            adults: booking.adults,
            childs: booking.childs,
            infants: booking.infants,
            seniors: booking.seniors,
            youths: booking.youths,
            isNote: false,
            note: "",
            paidDate: moment().format("DD/MM/YYYY HH:mm"),
          };
          const compiledFlightEmailTemplate =
            handlebars.compile(flightEmailTemplate);
          const flightEmailHtml =
            compiledFlightEmailTemplate(flightEmailParams);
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
            subject: "Your Flight Booking Confirmed!",
            html: flightEmailHtml,
          });

          const twilio = require("twilio")(
            setting !== null && setting.TWILIO_API_KEY !== ""
              ? setting.TWILIO_API_KEY
              : process.env.TWILIO_API_KEY,
            setting !== null && setting.TWILIO_API_SECRET_KEY
              ? setting.TWILIO_API_SECRET_KEY
              : process.env.TWILIO_API_SECRET_KEY
          );

          let smsContent = ``;
          if (booking.flightType == "OW") {
            smsContent += `Your flight reservation has been sucessfully confirmed under PNR: ${
              booking.pnr
            }. Kindly be aware that your check-in time is scheduled for ${moment(
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm")}.\r\n\r\n`;
            smsContent += `You can download your ticket using the following link:\r\n\r\n`;
            smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
            smsContent += `IrFlight`;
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
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              departCheckInDateTimeStr,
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
              arrivalCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              arrivalCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm")}.\r\n\r\n`;
            smsContent += `You can download your ticket using the following link:\r\n\r\n`;
            smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
            smsContent += `IrFlight`;
          }

          try {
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
              result: booking,
            });
          } catch (err) {
            return res.json({
              status: false,
              msg: err.message,
            });
          }
        } else {
          return res.json({
            status: false,
            msg: data.message,
          });
        }
      } else {
        let ttlValue = await getCalculateTimeLimitTime(cookie, {
          availabilitySearchType:
            booking.data.priceQuoteRequest.availabilitySearchType,
          currentTTL: null,
          exstBooking: false,
          openReturnBooking:
            booking.data.priceQuoteRequest.availabilitySearchType == "OW"
              ? false
              : true,
          unnPaxBooking: false,
          uuid: booking.data.uuid,
          waitlistBooking: false,
        });
        let data = booking.data;
        data.bookingPreference = {
          releaseTimeStr: ttlValue,
          standBy: false,
          timeLimit: true,
          waitList: false,
        };
        data.deliveryMethods = ["EMAIL"];
        data.itineraryLanguage = "en";
        await booking.update({
          data: data,
        });
        booking = await IranAirBook.findOne({ pnr: pnr });
        body = JSON.stringify(booking.data);
        const response = await axios.instance.post(
          `https://${domain}/agent/bookingcreation/create`,
          booking.data,
          {
            headers: {
              Cookie: cookie,
            },
          }
        );
        if (response.data.success) {
          const result = response.data.result;
          let releaseTimeLimit = result?.releaseTimestampGMT;
          let departCheckInDateTimeStr =
            result.flightSegments[0].checkInDateTimeStr;
          let arrivalCheckInDateTimeStr = "";
          if (booking.flightType === "RT") {
            arrivalCheckInDateTimeStr =
              result.flightSegments[1]?.checkInDateTimeStr;
          }

          const referenceId = getReferenceId(8);
          const pdfFileName = `pdf_${Date.now()}.pdf`;
          const qrCodeFileName = `qrCode_${Date.now()}.png`;
          await qrcode.toFile(
            `uploads/qrcodes/${qrCodeFileName}`,
            JSON.stringify({
              pnr: booking.pnr,
              firstName: booking.data.passengers[0].firstName,
              lastName: booking.data.passengers[0].lastName,
              ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
            })
          );
          await generateTimeLimitedPdf(
            req,
            res,
            domain,
            cookie,
            booking.pnr,
            booking,
            false,
            qrCodeFileName,
            pdfFileName
          );

          await booking.update({
            referenceId: referenceId,
            qrcode: qrCodeFileName,
            ticket: pdfFileName,
            orderNumber: orderNumber,
            departCheckInDateTimeStr: departCheckInDateTimeStr,
            arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
            releaseTimeLimit: releaseTimeLimit,
            status: "pending",
            isPaid: true,
            paidAt: Date.now(),
          });

          booking = await IranAirBook.findOne({ pnr: pnr });
          // SEND SMS TO FLIGHT STAFF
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
          const twilio = require("twilio")(
            TWILIO_API_KEY,
            TWILIO_API_SECRET_KEY
          );
          let content = `IrFlight booking Received.\r\n\r\n`;
          content += `Insufficient ${booking.accountLoginState} credit, please add credit and confirm the following booking:\r\n\r\n`;
          content += `PNR: ${booking.pnr}\r\n`;
          content += `No of passengers: ${
            Number(booking.adults) +
            Number(booking.childs) +
            Number(booking.infants) +
            Number(booking.seniors) +
            Number(booking.youths)
          }\r\n`;
          content += `Dep: ${booking.departFlight.departCode}\r\n`;
          content += `Arr: ${booking.departFlight.arrivalCode}\r\n\r\n`;
          content += `IrFlight`;
          const flightStaff = await IranAirStaff.findOne({
            type: booking.accountLoginState.toLowerCase(),
          }).populate("user");

          await twilio.messages
            .create({
              body: content,
              from: `+${TWILIO_PHONE}`,
              to: `+${flightStaff.user.phone}`,
            })
            .then(
              (msg) => {
                console.log("SENT==> ", msg);
              },
              (err) => {
                console.log("ERROR==>", err);
              }
            );

          const flightEmailTemplate = fs.readFileSync(
            path.join(__dirname, "../templates/flightTicketEmail.ejs"),
            "utf-8"
          );
          const flightEmailParams = {
            logoUrl: `${process.env.BASE_URL}/images/irflight.png`,
            iranairUrl: `${process.env.BASE_URL}/images/iranair.png`,
            departFlightUrl: `${process.env.BASE_URL}/images/departflight.png`,
            arrivalFlightUrl: `${process.env.BASE_URL}/images/returnflight.png`,
            ticketUrl: `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}`,
            isReturnWay: booking.flightType === "RT" ? true : false,
            pnr: booking.pnr,
            firstName: booking.data.passengers[0].firstName,
            lastName: booking.data.passengers[0].lastName,
            departFlightDepartCode: booking.departFlight.departCode,
            departFlightDepartCity: booking.departFlight.departCity,
            departFlightDepartDate: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY"),
            departFlightDepartDateTime: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            departFlightDepartTime: moment(
              booking.departFlight.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            departFlightArrivalCode: booking.departFlight.arrivalCode,
            departFlightArrivalCity: booking.departFlight.arrivalCity,
            departFlightArrivalDateTime: moment(
              booking.departFlight.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY"),
            departFlightArrivalTime: moment(
              booking.departFlight.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            departFlightDuration: booking.departFlight.duration,
            departExtraBaggages: booking.extraBaggagePrices.filter(
              (baggage) => baggage.type == "OW"
            ).length,
            departSpecialService: booking.wheelchairs[0].departWheelchair
              ? true
              : false,
            departFlightNo: booking.departFlight.flightNo,
            departFlightModel: booking.departFlight.aircraftModel,
            departFlightCabinClass: booking.departFlight.cabinClass,
            arrivalFlightDepartCode: booking.arrivalFlight?.departCode,
            arrivalFlightDepartCity: booking.arrivalFlight?.departCity,
            arrivalFlightDepartDate: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY"),
            arrivalFlightDepartDateTime: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            arrivalFlightDepartTime: moment(
              booking.arrivalFlight?.departDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            arrivalFlightArrivalCode: booking.arrivalFlight?.arrivalCode,
            arrivalFlightArrivalCity: booking.arrivalFlight?.arrivalCity,
            arrivalFlightArrivalDateTime: moment(
              booking.arrivalFlight?.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm MMMM Do YYYY"),
            arrivalFlightArrivalTime: moment(
              booking.arrivalFlight?.arrivalDate,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm"),
            arrivalFlightDuration: booking.arrivalFlight?.duration,
            arrivalExtraBaggages: booking.extraBaggagePrices.filter(
              (baggage) => baggage.type == "RT"
            ).length,
            arrivalSpecialService: booking.wheelchairs[0].returnWheelchair,
            arrivalFlightNo: booking.arrivalFlight?.flightNo,
            arrivalFlightModel: booking.arrivalFlight?.aircraftModel,
            arrivalFlightCabinClass: booking.arrivalFlight?.cabinClass,
            departCheckInDateTimeStr: departCheckInDateTimeStr,
            arrivalCheckInDateTimeStr: arrivalCheckInDateTimeStr,
            adults: booking.adults,
            childs: booking.childs,
            infants: booking.infants,
            seniors: booking.seniors,
            youths: booking.youths,
            isNote: false,
            note: "",
            paidDate: moment().format("DD/MM/YYYY HH:mm"),
          };
          const compiledFlightEmailTemplate =
            handlebars.compile(flightEmailTemplate);
          const flightEmailHtml =
            compiledFlightEmailTemplate(flightEmailParams);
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
            subject: "Your Flight Booking Confirmed!",
            html: flightEmailHtml,
          });

          let smsContent = ``;
          if (booking.flightType == "OW") {
            smsContent += `Your flight reservation has been sucessfully confirmed under PNR: ${
              booking.pnr
            }. Kindly be aware that your check-in time is scheduled for ${moment(
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm")}.\r\n\r\n`;
            smsContent += `You can download your ticket using the following link:\r\n\r\n`;
            smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
            smsContent += `IrFlight`;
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
              departCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              departCheckInDateTimeStr,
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
              arrivalCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("MMMM Do YYYY")} at ${moment(
              arrivalCheckInDateTimeStr,
              "DD/MM/YYYY HH:mm"
            ).format("HH:mm")}.\r\n\r\n`;
            smsContent += `You can download your ticket using the following link:\r\n\r\n`;
            smsContent += `${process.env.BASE_URL}/uploads/pdfs/${booking.ticket}\r\n\r\n`;
            smsContent += `IrFlight`;
          }

          try {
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
              result: booking,
            });
          } catch (err) {
            return res.json({
              status: false,
              msg: err.message,
            });
          }
        } else {
          return res.json({
            status: false,
            msg: response.data.message,
          });
        }
      }
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const fetchBooking = async (req, res) => {
  const { id } = req.params;
  const booking = await IranAirBook.findById(id);
  const credential = await IranAirCredential.findOne();
  return res.json({
    remainTime: credential.remainTime,
    booking,
  });
};

const getReferenceId = (length) => {
  const chars = "012345678901234567890123456789012345678901234567890123456789";
  let result = "";

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    result += chars[randomIndex];
  }

  return result;
};

const generatePdf = async (
  req,
  res,
  domain,
  cookie,
  pnr,
  booking,
  isAgent,
  qrcode,
  pdf
) => {
  try {
    const { data } = await axios.instance.post(
      `https://${domain}/agent/loadBooking/loadByPNR`,
      `pnr=${pnr}`,
      {
        headers: {
          Cookie: cookie,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    if (data.success) {
      const result = data.result;
      const flightTicketTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/flightTicketPdf.ejs"),
        "utf-8"
      );

      const { issuedByName, issuedByPhone, email, mobile } =
        await IranAirCredential.findOne();
      const baggageWeights = await BaggageWeight.find();
      const accountType = booking.accountLoginState;
      let passengers = result.passengerList;
      passengers.sort((a, b) => (a.sequence < b.sequence ? -1 : 1));

      const flightTicketParams = {
        isAgent: isAgent,
        isGlobal: !isAgent,
        pnr: result.bkgReference,
        agentName: issuedByName,
        agentPhone: issuedByPhone,
        paxContactEmail: email,
        paxContactPhone: mobile,
        passengers: passengers,
        flightSegments: result.flightSegments,
        isReturnWay: booking.flightType === "RT",
        departFlight: booking.departFlight,
        departSegmentCode: booking.departFlight
          ? `${booking.departFlight.departCode} - ${booking.departFlight.arrivalCode}`
          : "",
        arrivalFlight: booking.arrivalFlight,
        arrivalSegmentCode:
          booking.flightType === "RT"
            ? `${booking.arrivalFlight.departCode} - ${booking.arrivalFlight.arrivalCode}`
            : "",
        baggageWeights: baggageWeights,
        bookedAt: result.createdTimestamp,
        accountType: accountType,
        bkgStatus:
          result.bkgStatus == "TTL" ? "TICKETING TIMELIMIT" : "CONFIRMED",
        isTimeLimit: result.bkgStatus == "TTL" ? true : false,
        releaseAt:
          result.bkgStatus == "TTL"
            ? `${moment(result.releaseTimestampGMT).format("lll")} (GMT)`
            : "",
        qrcodeUrl: `${process.env.BASE_URL}/uploads/qrcodes/${qrcode}`,
        eticketUrl: `${process.env.BASE_URL}/images/eticket.png`,
        headerUrl: `${process.env.BASE_URL}/images/header_en.png`,
        passengerUrl: `${process.env.BASE_URL}/images/passenger_and_ticket_information.png`,
        travelUrl: `${process.env.BASE_URL}/images/travel_information.png`,
        footerUrl: `${process.env.BASE_URL}/images/footer_logo.png`,
        footer2Url: `${process.env.BASE_URL}/images/footer2.png`,
      };

      const compiledFlightTicketTemplate =
        handlebars.compile(flightTicketTemplate);
      const flightTicketHtml = compiledFlightTicketTemplate(flightTicketParams);
      const output = await htmlToPdf.generatePdf(
        {
          content: flightTicketHtml,
        },
        { format: "A4" }
      );

      fs.writeFileSync(`uploads/pdfs/${pdf}`, output);
      return true;
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const generateTimeLimitedPdf = async (
  req,
  res,
  domain,
  cookie,
  pnr,
  booking,
  isAgent,
  qrcode,
  pdf
) => {
  try {
    const { data } = await axios.instance.post(
      `https://${domain}/agent/loadBooking/loadByPNR`,
      `pnr=${pnr}`,
      {
        headers: {
          Cookie: cookie,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    if (data.success) {
      const result = data.result;
      const flightTicketTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/flightTicketPdf.ejs"),
        "utf-8"
      );

      const { issuedByName, issuedByPhone, email, mobile } =
        await IranAirCredential.findOne();
      const baggageWeights = await BaggageWeight.find();
      const accountType = booking.accountLoginState;
      let passengers = result.passengerList;
      passengers.sort((a, b) => (a.sequence < b.sequence ? -1 : 1));

      const flightTicketParams = {
        isAgent: isAgent,
        isGlobal: !isAgent,
        pnr: result.bkgReference,
        agentName: issuedByName,
        agentPhone: issuedByPhone,
        paxContactEmail: email,
        paxContactPhone: mobile,
        passengers: passengers,
        flightSegments: result.flightSegments,
        isReturnWay: booking.flightType === "RT",
        departFlight: booking.departFlight,
        departSegmentCode: booking.departFlight
          ? `${booking.departFlight.departCode} - ${booking.departFlight.arrivalCode}`
          : "",
        arrivalFlight: booking.arrivalFlight,
        arrivalSegmentCode:
          booking.flightType === "RT"
            ? `${booking.arrivalFlight.departCode} - ${booking.arrivalFlight.arrivalCode}`
            : "",
        baggageWeights: baggageWeights,
        bookedAt: result.createdTimestamp,
        accountType: accountType,
        qrcodeUrl: `${process.env.BASE_URL}/uploads/qrcodes/${qrcode}`,
        eticketUrl: `${process.env.BASE_URL}/images/eticket.png`,
        headerUrl: `${process.env.BASE_URL}/images/header_en.png`,
        passengerUrl: `${process.env.BASE_URL}/images/passenger_and_ticket_information.png`,
        travelUrl: `${process.env.BASE_URL}/images/travel_information.png`,
        footerUrl: `${process.env.BASE_URL}/images/footer_logo.png`,
        footer2Url: `${process.env.BASE_URL}/images/footer2.png`,
      };

      const compiledFlightTicketTemplate =
        handlebars.compile(flightTicketTemplate);
      const flightTicketHtml = compiledFlightTicketTemplate(flightTicketParams);
      const output = await htmlToPdf.generatePdf(
        {
          content: flightTicketHtml,
        },
        { format: "A4" }
      );

      fs.writeFileSync(`uploads/pdfs/${pdf}`, output);
      return true;
    } else {
      return res.json({
        status: false,
        msg: data.message,
      });
    }
  } catch (err) {
    if (err?.response?.status === 401) {
      return res.status(419).json({
        status: false,
        msg: "Please try to login again.",
      });
    } else {
      return res.json({
        status: false,
        msg: err.message,
      });
    }
  }
};

const getAgentBalance = async (cookie) => {
  try {
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/home/init`,
      {},
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return JSON.parse(data.result.agent).availableBalance ?? 0;
    } else {
      return 0;
    }
  } catch (err) {
    return 0;
  }
};

const getCalculateTimeLimitTime = async (cookie, params) => {
  try {
    const { domain } = await IranAirCredential.findOne();
    const { data } = await axios.instance.post(
      `https://${domain}/agent/bkgTimelimit/calculateTimeLimitTime`,
      params,
      {
        headers: {
          Cookie: cookie,
        },
      }
    );
    if (data.success) {
      return data.result.ttlValue;
    } else {
      return 0;
    }
  } catch (err) {
    return 0;
  }
};

module.exports = {
  login,
  init,
  getRate,
  getPNR,
  bookingInit,
  search,
  priceQuote,
  lookBookStat,
  ancillarySearch,
  baggageDetails,
  ssrDetails,
  paymentDetails,
  currencyConversion,
  calculateTimeLimitTime,
  createBooking,
  fetchBookings,
  fetchBooking,
  globalConfirmBooking,
  generatePdf,
  getNotifications,
  searchByCode,
  searchBookings,
  repriceBooking,
  bkgTimelimitBooking,
};
