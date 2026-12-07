const https = require("https");
const fs = require("fs");
const path = require("path");
const querystring = require("querystring");
const parseHTML = require("jquery-html-parser");
const moment = require("moment");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const { checkUserBalance } = require("../services/utility");
const YasinAirBook = require("../models/YasinAirBook");
const YasinAutoAssignment = require("../models/YasinAutoAssignment");
const YasinExchangeRate = require("../models/YasinExchangeRate");
const YasinCredential = require("../models/YasinCredential");
const User = require("../models/User");
const Setting = require("../models/Setting");
const ActionLog = require("../models/ActionLog");

const login = async (req, res) => {
  try {
    let { username, password } = req.body;
    const credential = await YasinCredential.findOne();
    if (credential) {
      username = credential.username;
      password = credential.password;
    }
    const request = https.request(
      {
        host: "yasinbooking.com",
        path: "/",
        method: "GET",
        headers: {
          Origin: "yasinbooking.com",
        },
      },
      (response) => {
        let data = "";
        let cookie = "";
        for (let _cookie of response.headers["set-cookie"]) {
          cookie += _cookie.split(";")[0] + "; ";
        }

        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", async () => {
          const $ = parseHTML(data);
          let requestVerificationToken = $(
            "#form0 [name='__RequestVerificationToken']"
          ).val();
          yasinAuth(cookie, username, password, requestVerificationToken, res);
        });
      }
    );

    request.on("error", (err) => {
      return res.status(420).json({
        status: false,
        msg: err.message,
      });
    });

    request.end();
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const yasinAuth = (cookie, username, password, token, res) => {
  return new Promise((resolve, reject) => {
    const body = querystring.stringify({
      __RequestVerificationToken: token,
      UserName: username,
      Password: password,
      "X-Requested-With": "XMLHttpRequest",
    });

    const request = https.request(
      {
        host: "yasinbooking.com",
        path: "/Account/LoginPopup?Length=7",
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "yasinbooking.com",
          "X-Requested-With": "XMLHttpRequest",
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (response) => {
        let data = "";
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", async () => {
          const result = JSON.parse(data);
          if (result.Error !== "") {
            return res.json({
              status: false,
              msg: result.Error,
            });
          } else {
            let newCookie = cookie;
            for (let _cookie of response.headers["set-cookie"]) {
              newCookie += _cookie.split(";")[0] + "; ";
            }
            return res.json({
              status: true,
              cookie: newCookie,
            });
          }
        });
      }
    );

    request.on("error", (err) => {
      return res.status(420).json({
        status: false,
        msg: err.message,
      });
    });
    request.write(body);
    request.end();
  });
};
const refreshToken = (cookie) => {
  return new Promise((resolve, reject) => {
    const request = https.request(
      {
        host: "yasinbooking.com",
        path: "/Account/RefreshToken",
        method: "GET",
        headers: {
          Cookie: cookie,
          Origin: "yasinbooking.com",
          "X-Requested-With": "XMLHttpRequest",
        },
      },
      (response) => {
        let data = "";
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", async () => {
          const $ = parseHTML(data);
          resolve($("[name='__RequestVerificationToken']").val());
        });
      }
    );

    request.on("error", (err) => {
      reject(err);
    });

    request.end();
  });
};

const search = async (req, res) => {
  let { cookie, params } = req.body;
  let verificationToken = await refreshToken(cookie);
  params["__RequestVerificationToken"] = verificationToken;
  const body = querystring.stringify(params);
  const request = https.request(
    {
      host: "yasinbooking.com",
      path: "/Reserve/Select",
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: "yasinbooking.com",
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
    },
    (response) => {
      let data = "";
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", async () => {
        const $ = parseHTML(data);
        if ($("title").text().trim() !== "Object moved") {
          const departFlights = [];
          const arrivalFlights = [];
          let departDates = [];
          for (let i = -3; i < 4; i++) {
            departDates.push(
              moment(params.Date1, "YYYY/MM/DD")
                .add(i, "days")
                .format("YYYY/MM/DD")
            );
          }
          $(".outbound-flight #date-slider-outbound .dslide").each(function (
            idx
          ) {
            if ($(this).hasClass("not-availabel")) {
              departFlights.push({
                date: departDates[idx],
                flight: null,
              });
            } else {
              let matches = $(this).attr("onclick").match(/-?\d+/g);
              let trElm = $(
                `.outbound-flight tbody tr[data-pathnumber="${matches[0]}"][data-calendarcode="${matches[1]}"]`
              );
              if (trElm.length > 1) {
                let flights = [];
                for (let id = 0; id < trElm.length; id++) {
                  if ($(trElm[id]).find("input").length > 0)
                    flights.push({
                      encryptedBcId: $(trElm[id])
                        .find("td:nth-child(1) #BcId1")
                        .data("encryptedbcid"),
                      flightImg: $(trElm[id])
                        .find("td:nth-child(2) img")
                        .attr("src"),
                      airportId1: params.AirportId1,
                      airportId1TextBox: params.AirportId1TextBox,
                      date: departDates[idx],
                      departTime: $(trElm[id])
                        .find("td:nth-child(3) .time")
                        .text()
                        .trim(),
                      airportId2: params.AirportId2,
                      airportId2TextBox: params.AirportId2TextBox,
                      arrivalTime: $(trElm[id])
                        .find("td:nth-child(4) .time")
                        .text()
                        .trim(),
                      flightNo: $(trElm[id])
                        .find("td:nth-child(5)")
                        .text()
                        .trim(),
                      cabinTypeCode: "Y",
                      duration: $(trElm[id])
                        .find("td:nth-child(7)")
                        .text()
                        .trim(),
                      stops: $(trElm[id]).find("td:nth-child(8)").text().trim(),
                      price: $(trElm[id])
                        .find("td:nth-child(9)")
                        .text()
                        .trim()
                        .match(/\d+/g)
                        .join(""),
                    });
                }
                departFlights.push({
                  date: departDates[idx],
                  flight: flights,
                });
              } else {
                let flights = [];
                flights.push({
                  encryptedBcId: $(trElm)
                    .find("td:nth-child(1) #BcId1")
                    .data("encryptedbcid"),
                  flightImg: $(trElm).find("td:nth-child(2) img").attr("src"),
                  airportId1: params.AirportId1,
                  airportId1TextBox: params.AirportId1TextBox,
                  date: departDates[idx],
                  departTime: $(trElm)
                    .find("td:nth-child(3) .time")
                    .text()
                    .trim(),
                  airportId2: params.AirportId2,
                  airportId2TextBox: params.AirportId2TextBox,
                  arrivalTime: $(trElm)
                    .find("td:nth-child(4) .time")
                    .text()
                    .trim(),
                  flightNo: $(trElm).find("td:nth-child(5)").text().trim(),
                  cabinTypeCode: "Y",
                  duration: $(trElm).find("td:nth-child(7)").text().trim(),
                  stops: $(trElm).find("td:nth-child(8)").text().trim(),
                  price: $(trElm)
                    .find("td:nth-child(9)")
                    .text()
                    .trim()
                    .match(/\d+/g)
                    .join(""),
                });
                departFlights.push({
                  date: departDates[idx],
                  flight: flights,
                });
              }
            }
          });

          if (params.TravelType == "GoReturn") {
            let arrivalDates = [];
            for (let i = -3; i < 4; i++) {
              arrivalDates.push(
                moment(params.Date2, "YYYY/MM/DD")
                  .add(i, "days")
                  .format("YYYY/MM/DD")
              );
            }

            $(".return-flight #date-slider-return .dslide").each(function (
              idx
            ) {
              if ($(this).hasClass("not-availabel")) {
                arrivalFlights.push({
                  date: arrivalDates[idx],
                  flight: null,
                });
              } else {
                let matches = $(this).attr("onclick").match(/-?\d+/g);
                let trElm = $(
                  `.return-flight tbody tr[data-pathnumber="${matches[0]}"][data-calendarcode="${matches[1]}"]`
                );
                arrivalFlights.push({
                  date: arrivalDates[idx],
                  flight: {
                    encryptedBcId: $(trElm)
                      .find("td:nth-child(1) #BcId2")
                      .data("encryptedbcid"),
                    flightImg: $(trElm).find("td:nth-child(2) img").attr("src"),
                    airportId1: params.AirportId2,
                    airportId1TextBox: params.AirportId2TextBox,
                    date: arrivalDates[idx],
                    departTime: $(trElm)
                      .find("td:nth-child(3) .time")
                      .text()
                      .trim(),
                    airportId2: params.AirportId1,
                    airportId2TextBox: params.AirportId1TextBox,
                    arrivalTime: $(trElm)
                      .find("td:nth-child(4) .time")
                      .text()
                      .trim(),
                    flightNo: $(trElm).find("td:nth-child(5)").text().trim(),
                    cabinTypeCode: "Y",
                    duration: $(trElm).find("td:nth-child(7)").text().trim(),
                    stops: $(trElm).find("td:nth-child(8)").text().trim(),
                    price: $(trElm)
                      .find("td:nth-child(9)")
                      .text()
                      .trim()
                      .match(/\d+/g)
                      .join(""),
                  },
                });
              }
            });
          }

          return res.json({
            status: true,
            result: {
              departFlights,
              arrivalFlights,
            },
          });
        } else {
          return res.status(420).json({
            status: false,
            msg: "Authentication failed.",
          });
        }
      });
    }
  );

  request.on("error", (err) => {
    return res.status(420).json({
      status: false,
      msg: err.message,
    });
  });

  request.write(body);
  request.end();
};

const checkSelectedFlights = async (req, res) => {
  let { cookie, params } = req.body;
  let verificationToken = await refreshToken(cookie);
  params["__RequestVerificationToken"] = verificationToken;
  params["X-Requested-With"] = "XMLHttpRequest";
  const body = querystring.stringify(params);
  const request = https.request(
    {
      host: "yasinbooking.com",
      path: "/Reserve/CheckSelectedFlights",
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: "yasinbooking.com",
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
    },
    (response) => {
      let data = "";
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", async () => {
        let result = JSON.parse(data);
        if (result.Error === "") {
          let price = await fetchPriceContent(cookie);
          return res.json({
            status: true,
            price: price,
          });
        } else {
          return res.status(420).json({
            status: false,
            msg: result.Error,
          });
        }
      });
    }
  );

  request.on("error", (err) => {
    return res.status(420).json({
      status: false,
      msg: err.message,
    });
  });

  request.write(body);
  request.end();
};

const fetchPriceContent = (cookie) => {
  return new Promise((resolve, reject) => {
    const request = https.request(
      {
        host: "yasinbooking.com",
        path: "/Reserve/Price",
        method: "GET",
        headers: {
          Cookie: cookie,
          Origin: "yasinbooking.com",
        },
      },
      (response) => {
        let data = "";
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", async () => {
          const $ = parseHTML(data);
          let price = {};
          $(".inclusive-price .price-details > div label").each(function (idx) {
            if ($(this).text().match(/Adult/g)) {
              let adult = $(this)
                .find("span")
                .text()
                .split("×")[1]
                .split("=")[0]
                .match(/\d+/g)
                .join("");
              price.adult = adult;
            } else if ($(this).text().match(/Child/g)) {
              let child = $(this)
                .find("span")
                .text()
                .split("×")[1]
                .split("=")[0]
                .match(/\d+/g)
                .join("");
              price.child = child;
            } else if (
              $(this)
                .text()
                .match(/Infant/g)
            ) {
              let infant = $(this)
                .find("span")
                .text()
                .split("×")[1]
                .split("=")[0]
                .match(/\d+/g)
                .join("");
              price.infant = infant;
            } else if ($(this).text().match(/Taxes/g)) {
              let taxes = $(this).find("span").text().match(/\d+/g).join("");
              price.taxes = taxes;
            } else if (
              $(this)
                .text()
                .match(/Commission/g)
            ) {
              let commission = $(this)
                .find("span")
                .text()
                .match(/\d+/g)
                .join("");
              price.commission = commission;
            }
          });

          resolve(price);
        });
      }
    );

    request.on("error", (err) => {
      reject(err);
    });

    request.end();
  });
};

const getDay = () => {
  switch (moment().day()) {
    case 0:
      return "sunday";
    case 1:
      return "monday";
    case 2:
      return "tuesday";
    case 3:
      return "wendesday";
    case 4:
      return "thursday";
    case 5:
      return "friday";
    case 6:
      return "saturday";
    default:
      return "sunday";
  }
};

const fetchPaymentInfo = async (req, res) => {
  let { cookie, params, booking } = req.body;
  const credential = await YasinCredential.findOne();
  if (credential.contactPhoneDialCode && credential.contactPhoneNumber) {
    params["Mobile1AreaCode"] = `+${credential.contactPhoneDialCode}`;
    params["Mobile1"] = credential.contactPhoneNumber;
  }
  let verificationToken = await refreshToken(cookie);

  params["__RequestVerificationToken"] = verificationToken;
  const body = querystring.stringify(params);
  const request = https.request(
    {
      host: "yasinbooking.com",
      path: "/Reserve/PaymentInfo",
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: "yasinbooking.com",
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
    },
    (response) => {
      let data = "";
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", async () => {
        const $ = parseHTML(data);
        if ($("title").text().trim() !== "Object moved") {
          let pnr = $(".refid").text();
          let encryptedReserveId = $("#EncryptedReserveId").val();
          let location = await doPayment(
            cookie,
            verificationToken,
            encryptedReserveId
          );

          try {
            booking.pnr = pnr;
            booking.reserveId = encryptedReserveId;
            booking.paymentLink = `https://yasinbooking.com${location}`;
            const day = getDay();
            const time = moment().format("HH:mm");
            const assignment = await YasinAutoAssignment.findOne({
              days: { $in: day },
              fromTime: {
                $lte: time,
              },
              toTime: {
                $gt: time,
              },
            });
            const setting = await Setting.findOne();
            if (setting.IS_YAS_AUTO_ASSIGNMENT && assignment) {
              booking.staff = assignment.staff;
            }

            let user = await User.findById(booking.agent).populate("currency");
            const amount = booking.totalPrice;
            if (checkUserBalance(user, amount)) {
              await user.update({
                credit: Number(user.credit) - Number(amount),
              });
              await ActionLog.create({
                agent: user._id,
                type: "BOOK_YASINAIR",
                price: -Number(amount),
                previousCredit: Number(user.credit),
                availableCredit: Number(user.credit) - Number(amount),
              });
              const yasinBooking = await YasinAirBook.create(booking);
              if (yasinBooking.staff) {
                let user = await User.findById(yasinBooking.staff);
                const setting = await Setting.findOne();
                // send email
                const logo = await Setting.findOne();
                const logoUrl = logo
                  ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
                  : `${process.env.BASE_URL}/images/logo.png`;

                sgMail.setApiKey(
                  setting !== null && setting.SENDGRID_API_KEY !== ""
                    ? setting.SENDGRID_API_KEY
                    : process.env.SENDGRID_API_KEY
                );
                const emailTemplate = fs.readFileSync(
                  path.join(__dirname, "../templates/yasinAcceptEmail.ejs"),
                  "utf-8"
                );
                const params = {
                  logoUrl: logoUrl,
                  bookingDate: moment(yasinBooking.createdAt).format(
                    "DD/MM/YYYY HH:mm"
                  ),
                  paymentLink: yasinBooking.paymentLink,
                  pessengerCount:
                    booking.adultCount +
                    booking.childCount +
                    booking.infantCount,
                  isAdult: booking.adultCount > 0 ? true : false,
                  adultCount: booking.adultCount,
                  isChild: booking.childCount > 0 ? true : false,
                  childCount: booking.childCount,
                  isInfant: booking.infantCount > 0 ? true : false,
                  infantCount: booking.infantCount,
                  cabinType: booking.cabinType,
                  from: booking.departFlight.airportId1TextBox,
                  to: booking.departFlight.airportId2TextBox,
                  departureTime: `${booking.departFlight.date} ${booking.departFlight.departTime}`,
                };
                const compiledEmailTemplate = handlebars.compile(emailTemplate);
                const html = compiledEmailTemplate(params);
                await sgMail.send({
                  to: user.email,
                  from:
                    setting !== null && setting.SENDGRID_USER
                      ? setting.SENDGRID_USER
                      : process.env.SENDGRID_USER,
                  subject:
                    "Yasin Booking Received:" +
                    moment().format("DD/MM/YYYY HH:mm"),
                  html: html,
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

                let smsContent = `Yasin Booking Received:\r\n\r\n`;
                smsContent += `Payment Link: ${yasinBooking.paymentLink}\r\n`;
                smsContent += `Booking Date: ${moment(
                  yasinBooking.createdAt
                ).format("DD/MM/YYYY HH:mm")}\r\n`;
                smsContent += `Cabin Type: ${booking.cabinType}\r\n`;
                smsContent += `No of passengers: ${
                  booking.adultCount + booking.childCount + booking.infantCount
                }\r\n`;
                if (booking.adultCount > 0)
                  smsContent += ` Adult: ${booking.adultCount}\r\n`;
                if (booking.childCount > 0)
                  smsContent += ` Child: ${booking.childCount}\r\n`;
                if (booking.infantCount > 0)
                  smsContent += ` Infant: ${booking.infantCount}\r\n`;
                smsContent += `From: ${booking.departFlight.airportId1TextBox}\r\n`;
                smsContent += `To: ${booking.departFlight.airportId2TextBox}\r\n`;
                smsContent += `Departure Time: ${booking.departFlight.date} ${booking.departFlight.departTime}\r\n\r\n`;
                smsContent += `IrVisa`;

                await twilio.messages.create({
                  body: smsContent,
                  from: `+${
                    setting !== null && setting.TWILIO_PHONE
                      ? setting.TWILIO_PHONE
                      : process.env.TWILIO_PHONE
                  }`,
                  to: user.phone,
                });
              }
              return res.json({
                status: true,
                result: yasinBooking,
                msg: "Successfully booked the flight.",
              });
            } else {
              return res.json({
                status: false,
                msg: "Your credit is too unsufficient to apply this booking.",
              });
            }
          } catch (err) {
            return res.json({
              status: false,
              msg: err.message,
            });
          }
        } else {
          return res.status(420).json({
            status: false,
            msg: "Authentication failed.",
          });
        }
      });
    }
  );

  request.on("error", (err) => {
    return res.status(420).json({
      status: false,
      msg: err.message,
    });
  });

  request.write(body);
  request.end();
};

const doPayment = (cookie, verificationToken, reserveId) => {
  return new Promise((resolve, reject) => {
    const body = querystring.stringify({
      __RequestVerificationToken: verificationToken,
      EncryptedReserveId: reserveId,
    });

    const request = https.request(
      {
        host: "yasinbooking.com",
        path: "/Reserve/DoPayment",
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "yasinbooking.com",
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (response) => {
        if (response.headers.location) {
          resolve(response.headers.location);
        } else {
          reject("Payment setting is failed.");
        }
      }
    );

    request.on("error", (err) => {
      reject(err);
    });

    request.write(body);
    request.end();
  });
};

module.exports = {
  login,
  search,
  checkSelectedFlights,
  fetchPaymentInfo,
};
