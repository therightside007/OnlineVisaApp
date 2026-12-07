const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const qrcode = require("qrcode");
const bwipjs = require("bwip-js");
var htmlToPdf = require("html-pdf-node");
const moment = require("moment");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const vision = require("@google-cloud/vision");
const client = new vision.ImageAnnotatorClient({
  keyFilename: "./APIKey.json",
});
const parse = require("mrz").parse;
const dvAxios = require("devergroup-request").default;
const axios = new dvAxios({
  autoUserAgent: true,
  axiosOpt: {
    timeout: 10000,
  },
});
const { randomCode } = require("../services/utility");
const mongoose = require("mongoose");
const User = require("../models/User");
const Setting = require("../models/Setting");
const Application = require("../models/Application");
const Transaction = require("../models/Transaction");
const VisaType = require("../models/VisaType");
const VisaPrice = require("../models/VisaPrice");
const AgentVisaPrice = require("../models/AgentVisaPrice");
const TravelType = require("../models/TravelType");
const Logo = require("../models/Logo");
const CountryModel = require("../models/Country");
const Occupation = require("../models/Occupation");
const Mission = require("../models/Mission");
const AutoAssignment = require("../models/AutoAssignment");
const ReferralSetting = require("../models/ReferralSetting");
const ReferralLink = require("../models/ReferralLink");
const ApplicationExchangeRate = require("../models/ApplicationExchangeRate");
const ActionLog = require("../models/ActionLog");
const countriesInEurope = require("../services/countriesInEurope.json");
const europeanCountries = require("../services/europeanCoutries.json");

const init = async (req, res) => {
  const { country } = req.query;

  let visaTypes = [];
  const visaPrices = await VisaPrice.find({
    country: "default",
    status: true,
  })
    .populate([
      {
        path: "visaType",
        populate: {
          path: "stay_duration",
        },
      },
    ])
    .lean();

  for (const visaPrice of visaPrices) {
    const _visaPrice = await VisaPrice.findOne({
      visaType: visaPrice.visaType._id,
      country: country,
      status: true,
    })
      .populate({
        path: "visaType",
        populate: {
          path: "stay_duration",
        },
      })
      .lean();

    if (_visaPrice === null) {
      visaTypes.push({
        ...visaPrice.visaType,
        usd_price: visaPrice.usd_price,
        gbp_price: visaPrice.gbp_price,
        eur_price: visaPrice.eur_price,
        cad_price: visaPrice.cad_price,
      });
    } else {
      visaTypes.push({
        ..._visaPrice.visaType,
        usd_price: _visaPrice.usd_price,
        gbp_price: _visaPrice.gbp_price,
        eur_price: _visaPrice.eur_price,
        cad_price: _visaPrice.cad_price,
      });
    }
  }

  const countries = await CountryModel.find({ status: true }).sort({ name: 1 });
  const travelTypes = await TravelType.find();
  const occupations = await Occupation.find();
  const missions = await Mission.find();

  res.json({
    countries,
    visaTypes,
    travelTypes,
    occupations,
    missions,
  });
};

const getVisaTypes = async (req, res) => {
  let types = await VisaType.find().populate("stay_duration");
  return res.json(types);
};

const getVisaPrices = async (req, res) => {
  const { country, currency, status = false } = req.query;
  let visaTypes = [];
  let visaPrices = [];

  visaPrices = await VisaPrice.find({
    country: country,
    [`${currency}_price`]: { $ne: 0 },
    status: true,
  })
    .populate([
      {
        path: "visaType",
        populate: {
          path: "stay_duration",
        },
      },
    ])
    .lean();

  if (visaPrices.length == 0) {
    visaPrices = await VisaPrice.find({
      country: "default",
      [`${currency}_price`]: { $ne: 0 },
      status: true,
    })
      .populate([
        {
          path: "visaType",
          populate: {
            path: "stay_duration",
          },
        },
      ])
      .lean();
  }

  for (const visaPrice of visaPrices) {
    if (status || visaPrice.visaType.status) {
      visaTypes.push({
        ...visaPrice.visaType,
        usd_price: visaPrice.usd_price,
        gbp_price: visaPrice.gbp_price,
        eur_price: visaPrice.eur_price,
        cad_price: visaPrice.cad_price,
      });
    }
  }

  res.json(visaTypes);
};

const getAgentVisaPrices = async (req, res) => {
  let { categoryId, agentId, country, status = false } = req.query;
  let visaTypes = [];
  let visaPrices = [];
  visaPrices = await AgentVisaPrice.find({
    category: categoryId,
    country: country,
    price: {
      $ne: 0,
    },
    status: true,
  })
    .populate([
      {
        path: "visaType",
        populate: {
          path: "stay_duration",
        },
      },
    ])
    .lean();

  if (visaPrices.length == 0) {
    visaPrices = await AgentVisaPrice.find({
      category: categoryId,
      country: "default",
      price: {
        $ne: 0,
      },
      status: true,
    })
      .populate([
        {
          path: "visaType",
          populate: {
            path: "stay_duration",
          },
        },
      ])
      .lean();
  }

  const agent = await User.findById(agentId).populate("currency");
  const exchangeRate = await ApplicationExchangeRate.findOne({
    baseCurrency: "GBP",
    currency: agent.currency.name,
  });
  let rate = 1;
  if (exchangeRate) {
    rate = exchangeRate.rate;
  }

  for (let visaPrice of visaPrices) {
    if (status || visaPrice.visaType.status) {
      visaTypes.push({
        ...visaPrice.visaType,
        price: visaPrice.price * rate,
      });
    }
  }
  res.json(visaTypes);
};

const getTravelTypes = async (req, res) => {
  let travelTypes = await TravelType.find();
  res.json(travelTypes);
};

const extractData = async (req, res) => {
  try {
    let { filename } = req.file;
    let passportPhoto = `uploads/photos/${filename}`;
    const imageBuffer = fs.readFileSync(passportPhoto);
    const base64Image = imageBuffer.toString("base64");
    const { data } = await axios.instance.post(
      `https://vision.googleapis.com/v1/images:annotate?key=AIzaSyB4w4AznAKyMChMPCQpR9wNuCDOok34qKM`,
      {
        requests: [
          {
            image: {
              content: base64Image,
            },
            features: [
              {
                type: "TEXT_DETECTION",
                maxResults: 1,
              },
            ],
          },
        ],
      }
    );
    let mainResult = data.responses[0].textAnnotations[0].description;
    let results = mainResult.split(/\n/g);
    results = results.filter((result) => result.includes("<"));
    let line1 = results[0].replace(/\s/g, "");
    let line2 = results[1].replace(/\s/g, "");
    let mrzToDecode = `${line1}\n${line2}`;
    let { fields } = parse(mrzToDecode);
    res.json(fields);
    // let { filename } = req.file;
    // let passportPhoto = `uploads/photos/${filename}`;
    // const [result] = await client.textDetection(passportPhoto);
    // const texts = result.textAnnotations;
    // let mainResult = texts[0].description;
    // let results = mainResult.split(/\n/g);

    // results = results.filter((result) => result.includes("<"));
    // let line1 = results[0].replace(/\s/g, "");
    // let line2 = results[1].replace(/\s/g, "");
    // let mrzToDecode = `${line1}\n${line2}`;
    // let { fields } = parse(mrzToDecode);
    // if (fs.existsSync(passportPhoto)) fs.unlinkSync(passportPhoto);
    // res.json(fields);
  } catch (err) {
    console.log(err.message);
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const create = async (req, res) => {
  try {
    let data = req.body,
      personalPhotoFlag = 0,
      passportPhotoFlag = 0,
      residentialPermitFlag = 0,
      extendedPassportStickerFlag = 0,
      personalPhoto = null,
      passportPhoto = null,
      residentialPermit = null,
      extendedPassportSticker = null,
      persons = [],
      amount = 0;

    for (let i = 0; i < data.firstName.length; i++) {
      let code = "uk";
      if (data.passportIssuer[i] == "can") {
        code = "ca";
      } else if (
        countriesInEurope.find(
          (country) => country.abbreviation === data.passportIssuer[i]
        )
      ) {
        code = "eu";
      } else {
        code = "uk";
      }

      let visaPrice = await VisaPrice.findOne({
        visaType: mongoose.Types.ObjectId(data.visaType[i]),
        country: !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
          ? data.nationality[i]
          : `${data.nationality[i]}-${code}`,
      });
      if (visaPrice === null) {
        visaPrice = await VisaPrice.findOne({
          visaType: mongoose.Types.ObjectId(data.visaType[i]),
          country: "default",
        });
      }
      if (visaPrice !== null) {
        amount += Number(visaPrice[`${data.currency}_price`]);
      }
      if (data.isPersonalPhoto && data.isPersonalPhoto[i] == "true") {
        let file = req.files["personalPhoto[]"][personalPhotoFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .resize(400, 600, { fit: "fill" })
          .jpeg({ quality: 90 })
          .toFile(path.resolve(file.destination, "personal_photos", filename));
        fs.unlinkSync(file.path);
        personalPhoto = filename;
        personalPhotoFlag++;
      } else {
        personalPhoto = null;
      }

      if (data.isPassportPhoto && data.isPassportPhoto[i] == "true") {
        let file = req.files["passportPhoto[]"][passportPhotoFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .resize(800, 600, { fit: "fill" })
          .jpeg({ quality: 90 })
          .toFile(path.resolve(file.destination, "passport_photos", filename));
        fs.unlinkSync(file.path);
        passportPhoto = filename;
        passportPhotoFlag++;
      } else {
        passportPhoto = null;
      }

      if (data.isResidentialPermit && data.isResidentialPermit[i] == "true") {
        let file = req.files["residentialPermit[]"][residentialPermitFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .jpeg({ quality: 90 })
          .toFile(
            path.resolve(file.destination, "residential_permits", filename)
          );
        fs.unlinkSync(file.path);
        residentialPermit = filename;
        residentialPermitFlag++;
      } else {
        residentialPermit = null;
      }

      if (
        data.isExtendedPassportSticker &&
        data.isExtendedPassportSticker[i] == "true"
      ) {
        let file =
          req.files["extendedPassportSticker[]"][extendedPassportStickerFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .jpeg({ quality: 90 })
          .toFile(
            path.resolve(
              file.destination,
              "extended_passport_stickers",
              filename
            )
          );
        fs.unlinkSync(file.path);
        extendedPassportSticker = filename;
        extendedPassportStickerFlag++;
      } else {
        extendedPassportSticker = null;
      }

      let person = {
        firstName: data.firstName[i],
        lastName: data.lastName[i],
        fatherName:
          typeof data.fatherName == "undefined" ? "" : data.fatherName[i],
        birthday: data.birthday[i],
        nationality: data.nationality[i],
        prevNationality:
          typeof data.prevNationality == "undefined"
            ? ""
            : data.prevNationality[i],
        passportIssuer: data.passportIssuer[i],
        occupation:
          typeof data.occupation == "undefined" ? null : data.occupation[i],
        visaType: data.visaType[i],
        travelType:
          typeof data.travelType == "undefined" ? null : data.travelType[i],
        passportNumber: data.passportNumber[i],
        isVisited:
          typeof data.isVisited == "undefined" ? false : data.isVisited[i],
        expireDate: data.expireDate[i],
        personalPhoto: personalPhoto,
        passportPhoto: passportPhoto,
        residentialPermit: residentialPermit,
        extendedPassportSticker: extendedPassportSticker,
      };
      persons.push(person);
    }

    let application = await Application.create({
      mission: data.mission,
      email: data.email,
      phone: data.phone,
      amount: amount,
      currency: data.currency,
      persons: persons,
      isPaid: false,
      noteByUser: data.noteByUser,
    });

    const setting = await Setting.findOne();

    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY
        ? setting.STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount * 100,
      currency: data.currency,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    res.json({
      status: true,
      application: application,
      clientSecret: paymentIntent.client_secret,
    });

    res.on("finish", () => {
      setTimeout(() => {
        notifyUnpaidVisa(application._id, req);
      }, 300000);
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
    let data = req.body,
      personalPhotoFlag = 0,
      passportPhotoFlag = 0,
      residentialPermitFlag = 0,
      extendedPassportStickerFlag = 0,
      passportPhoto = [],
      personalPhoto = [],
      residentialPermit = [],
      extendedPassportSticker = [],
      persons = [],
      amount = 0;

    const application = await Application.findById(id);
    for (let i = 0; i < data.firstName.length; i++) {
      if (
        application.by == "agent" &&
        (application.status == 4 ||
          application.status == 5 ||
          application.status == 6)
      ) {
        const user = await User.findOne({
          _id: application.agent,
        }).populate(["currency"]);
        let rate = 1;
        const exchangeRate = await ApplicationExchangeRate.findOne({
          baseCurrency: "GBP",
          currency: user.currency.name,
        });
        if (exchangeRate) rate = exchangeRate.rate;

        let category = user?.category;
        let isVisaPrice;
        let updateVisaPrice;
        let code = "uk";
        if (data.passportIssuer[i] === "can") {
          code = "ca";
        } else if (
          countriesInEurope.find(
            (country) => country.abbreviation === data.passportIssuer[i]
          )
        ) {
          code = "eu";
        } else {
          code = "uk";
        }
        if (!category) {
          isVisaPrice = await VisaPrice.findOne({
            visaType: application.persons[0]?.visaType.valueOf(),
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
                ? data.nationality[i]
                : `${data.nationality[i]}-${code}`
              : data?.passportIssuer[i],
          });

          if (!isVisaPrice)
            isVisaPrice = await VisaPrice.findOne({
              visaType: application.persons[0]?.visaType.valueOf(),
              country: "default",
            });

          updateVisaPrice = await VisaPrice.findOne({
            visaType: data?.visaType[i].valueOf(),
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
                ? data.nationality[i]
                : `${data.nationality[i]}-${code}`
              : data?.passportIssuer[i],
          });

          if (!updateVisaPrice)
            updateVisaPrice = await VisaPrice.findOne({
              visaType: data?.visaType[i].valueOf(),
              country: "default",
            });
        } else {
          isVisaPrice = await AgentVisaPrice.findOne({
            visaType: application.persons[0]?.visaType.valueOf(),
            category: category,
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(application.persons[i]?.nationality)
                ? application.persons[i]?.nationality
                : `${application.persons[i]?.nationality}-${code}`
              : application.persons[i]?.passportIssuer,
          });

          if (!isVisaPrice)
            isVisaPrice = await AgentVisaPrice.findOne({
              visaType: application.persons[i]?.visaType.valueOf(),
              category: category,
              country: "default",
            });

          updateVisaPrice = await AgentVisaPrice.findOne({
            visaType: data?.visaType[i].valueOf(),
            category: category,
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
                ? data.nationality[i]
                : `${data.nationality[i]}-${code}`
              : data?.passportIssuer[i],
          });

          if (!updateVisaPrice)
            updateVisaPrice = await AgentVisaPrice.findOne({
              visaType: data?.visaType[i].valueOf(),
              category: category,
              country: "default",
            });
        }

        try {
          if (application.by === "agent") {
            let credit = user.credit;
            if (Number(isVisaPrice.price) != Number(updateVisaPrice.price)) {
              credit =
                Number(credit) +
                Number(isVisaPrice.price) * rate -
                Number(updateVisaPrice.price) * rate;
              await user.update({
                credit: credit,
              });
              await ActionLog.create({
                agent: application.agent,
                type: "CHANGE_VISA_TYPE",
                price:
                  Number(isVisaPrice.price) * rate -
                  Number(updateVisaPrice.price) * rate,
                previousCredit: Number(user.credit),
                availableCredit: Number(credit),
              });
            }
          }
        } catch (err) {
          console.log(err);
        }
      }
    }

    for (let i = 0; i < data.firstName.length; i++) {
      let code = "uk";
      if (data.passportIssuer[i] === "can") {
        code = "ca";
      } else if (
        countriesInEurope.find(
          (country) => country.abbreviation === data.passportIssuer[i]
        )
      ) {
        code = "eu";
      } else {
        code = "uk";
      }
      if (application.by == "agent") {
        const user = await User.findOne({
          _id: application.agent,
        }).populate(["currency"]);
        const exchangeRate = await ApplicationExchangeRate.findOne({
          baseCurrency: "GBP",
          currency: user.currency.name,
        });
        let rate = 1;
        if (exchangeRate) rate = exchangeRate.rate;
        let category = user?.category;
        let updateVisaPrice;
        if (!category) {
          updateVisaPrice = await VisaPrice.findOne({
            visaType: data?.visaType[i].valueOf(),
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
                ? data.nationality[i]
                : `${data.nationality[i]}-${code}`
              : data?.passportIssuer[i],
          });

          if (updateVisaPrice == null)
            updateVisaPrice = await VisaPrice.findOne({
              visaType: data?.visaType[i].valueOf(),
              country: "default",
            });
        } else {
          updateVisaPrice = await AgentVisaPrice.findOne({
            visaType: data?.visaType[i].valueOf(),
            category: category,
            country: moment(application.createdAt).isAfter(
              moment("2024-01-28 09:50")
            )
              ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
                ? data.nationality[i]
                : `${data.nationality[i]}-${code}`
              : data?.passportIssuer[i],
          });

          if (updateVisaPrice == null)
            updateVisaPrice = await AgentVisaPrice.findOne({
              visaType: data?.visaType[i].valueOf(),
              category: category,
              country: "default",
            });
        }
        if (updateVisaPrice !== null)
          amount += Number(updateVisaPrice.price) * rate;
      } else {
        let code = "uk";
        if (data.passportIssuer[i] === "can") {
          code = "ca";
        } else if (
          countriesInEurope.find(
            (country) => country.abbreviation === data.passportIssuer[i]
          )
        ) {
          code = "eu";
        } else {
          code = "uk";
        }

        let visaPrice = await VisaPrice.findOne({
          visaType: mongoose.Types.ObjectId(data.visaType[i]),
          country: moment(application.createdAt).isAfter(
            moment("2024-01-28 09:50")
          )
            ? !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
              ? data.nationality[i]
              : `${data.nationality[i]}-${code}`
            : data.passportIssuer[i],
        });
        if (visaPrice === null) {
          visaPrice = await VisaPrice.findOne({
            visaType: mongoose.Types.ObjectId(data.visaType[i]),
            country: "default",
          });
        }
        if (visaPrice !== null && data?.currency !== "") {
          amount += Number(visaPrice[`${data.currency}_price`]);
        }
      }
      if (data.isPersonalPhoto && data.isPersonalPhoto[i] == "true") {
        let file = req.files["personalPhoto[]"][personalPhotoFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .resize(400, 600, { fit: "fill" })
          .jpeg({ quality: 90 })
          .toFile(path.resolve(file.destination, "personal_photos", filename));
        fs.unlinkSync(file.path);
        if (application.persons[i].personalPhoto) {
          let photo = `uploads/personal_photos/${application.persons[i].personalPhoto}`;
          if (fs.existsSync(photo)) fs.unlinkSync(photo);
        }
        personalPhoto.push(filename);
        personalPhotoFlag++;
      } else {
        personalPhoto.push(application.persons[i].personalPhoto);
      }

      if (data.isPassportPhoto && data.isPassportPhoto[i] == "true") {
        let file = req.files["passportPhoto[]"][passportPhotoFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .resize(800, 600, { fit: "fill" })
          .jpeg({ quality: 90 })
          .toFile(path.resolve(file.destination, "passport_photos", filename));
        fs.unlinkSync(file.path);
        if (application.persons[i].passportPhoto) {
          let photo = `uploads/passport_photos/${application.persons[i].passportPhoto}`;
          if (fs.existsSync(photo)) fs.unlinkSync(photo);
        }
        passportPhoto.push(filename);
        passportPhotoFlag++;
      } else {
        passportPhoto.push(application.persons[i].passportPhoto);
      }

      if (data.isResidentialPermit && data.isResidentialPermit[i] == "true") {
        let file = req.files["residentialPermit[]"][residentialPermitFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .jpeg({ quality: 90 })
          .toFile(
            path.resolve(file.destination, "residential_permits", filename)
          );
        fs.unlinkSync(file.path);
        if (application.persons[i].residentialPermit) {
          let photo = `uploads/residential_permits/${application.persons[i].residentialPermit}`;
          if (fs.existsSync(photo)) fs.unlinkSync(photo);
        }
        residentialPermit.push(filename);
        residentialPermitFlag++;
      } else {
        residentialPermit.push(application.persons[i].residentialPermit);
      }

      if (
        data.isExtendedPassportSticker &&
        data.isExtendedPassportSticker[i] == "true"
      ) {
        let file =
          req.files["extendedPassportSticker[]"][extendedPassportStickerFlag];
        let filename = path.parse(file.filename).name + ".jpg";
        await sharp(file.path)
          .jpeg({ quality: 90 })
          .toFile(
            path.resolve(
              file.destination,
              "extended_passport_stickers",
              filename
            )
          );
        fs.unlinkSync(file.path);
        if (application.persons[i].extendedPassportSticker) {
          let photo = `uploads/extended_passport_stickers/${application.persons[i].extendedPassportSticker}`;
          if (fs.existsSync(photo)) fs.unlinkSync(photo);
        }
        extendedPassportSticker.push(filename);
        extendedPassportStickerFlag++;
      } else {
        extendedPassportSticker.push(
          application.persons[i].extendedPassportSticker
        );
      }

      let person = {
        firstName: data.firstName[i],
        lastName: data.lastName[i],
        fatherName: data.fatherName[i],
        birthday: data.birthday[i],
        nationality: data.nationality[i],
        prevNationality:
          data.prevNationality[i] && data.visaType[i] !== "undefined"
            ? data.prevNationality[i]
            : "",
        passportIssuer: data.passportIssuer[i],
        visaType:
          data.visaType[i] && data.visaType[i] !== "undefined"
            ? data.visaType[i]
            : null,
        passportNumber: data.passportNumber[i],
        expireDate: data.expireDate[i],
        personalPhoto: personalPhoto[i]
          ? personalPhoto[i]
          : application.persons[i].personalPhoto,
        passportPhoto: passportPhoto[i]
          ? passportPhoto[i]
          : application.persons[i].passportPhoto,
        residentialPermit: residentialPermit[i]
          ? residentialPermit[i]
          : application.persons[i].residentialPermit,
        extendedPassportSticker: extendedPassportSticker[i]
          ? extendedPassportSticker[i]
          : application.persons[i].extendedPassportSticker,
      };

      if (data?.occupation)
        person = {
          ...person,
          occupation:
            data.occupation[i] && data.occupation[i] !== "undefined"
              ? data.occupation[i]
              : null,
        };

      if (data?.travelType)
        person = {
          ...person,
          travelType:
            data.travelType[i] && data.travelType[i] !== "undefined"
              ? data.travelType[i]
              : null,
        };

      if (data?.isVisited)
        person = {
          ...person,
          isVisited: data?.isVisited[i],
        };

      persons.push(person);
    }
    let applicationItem = {
      mission: data.mission,
      email: data.email,
      phone: data.phone,
      noteByUser: data.noteByUser,
      persons: persons,
      amount: amount,
    };

    if (data?.email)
      applicationItem = {
        ...applicationItem,
        email: data.email,
      };

    if (data?.phone)
      applicationItem = {
        ...applicationItem,
        phone: data.phone,
      };

    await Application.findByIdAndUpdate(id, applicationItem);

    res.json({
      status: true,
      msg: "Successfully updated.",
    });
  } catch (err) {
    console.log(err);
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const notifyUnpaidVisa = async (id, req) => {
  let application = await Application.findById(id);
  if (application.status == 3 && application.isPaid == false) {
    // send email
    const { email, phone } = application;
    const setting = await Setting.findOne();
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;

    const pendingEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../templates/pendingEmail.ejs"),
      "utf-8"
    );
    const pendingParams = {
      logoUrl: logoUrl,
      applicantsNumber: application.persons.length,
      amount: application.amount,
      currency: application.currency.toUpperCase(),
      submittedDate: moment(application.createdAt).format("DD/MM/YYYY"),
      paymentLink: `${process.env.BASE_URL}/visa-payment/?id=${application._id}`,
    };
    const compiledPendingEmailTemplate =
      handlebars.compile(pendingEmailTemplate);
    const pendingEmailHtml = compiledPendingEmailTemplate(pendingParams);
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
      subject: "Your application is currently pending payment.",
      html: pendingEmailHtml,
    });

    const twilio = require("twilio")(
      setting !== null && setting.TWILIO_API_KEY !== ""
        ? setting.TWILIO_API_KEY
        : process.env.TWILIO_API_KEY,
      setting !== null && setting.TWILIO_API_SECRET_KEY
        ? setting.TWILIO_API_SECRET_KEY
        : process.env.TWILIO_API_SECRET_KEY
    );
    let smsContent = "";
    smsContent += `Dear ${application.persons[0].firstName} ${application.persons[0].lastName}\n\r\n\r`;
    smsContent += `Your application is currently pending payment. To process your Visa application, please make the payment using the following link.\n\r\n\r`;
    smsContent += `${process.env.BASE_URL}/visa-payment/?id=${application._id}\n\r\n\r`;
    smsContent += `Kindly note that if payment is not received within 5 working days, your application will be removed from the system.\n\r\n\r`;
    smsContent += `Thank you, IrVisa`;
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
    } catch (err) {
      console.log(err.message);
    }
  }
};

const getCountryCodeFromCurrency = (currency) => {
  switch (currency) {
    case "gbp":
      return "UK";
    case "usd":
      return "US";
    case "cad":
      return "CA";
    case "euro":
      return "EU";
    default:
      return "US";
  }
};

const getCurrencySymbolFromCountry = (country) => {
  switch (country) {
    case "US":
      return "$";
    case "CA":
      return "C$";
    case "UK":
      return "£";
    case "EU":
      return "€";
  }
};

const getCurrencySymbol = (currency) => {
  switch (currency) {
    case "gbp":
      return "£";
    case "euro":
      return "€";
    case "cad":
      return "C$";
    case "usd":
      return "$";
  }
};

const fetchPromocodeByReferralCode = async (req, res) => {
  const { code } = req.params;
  const referralLink = await ReferralLink.findOne({ referralCode: code });
  if (referralLink) {
    return res.json(referralLink.promoCode);
  } else {
    return res.json("");
  }
};

const validPromoCode = async (req, res) => {
  const { id, promoCode } = req.body;
  const application = await Application.findById(id);
  const referralLink = await ReferralLink.findOne({
    promoCode: promoCode,
  });
  const referralSetting = await ReferralSetting.findOne({
    country: getCountryCodeFromCurrency(application.currency),
  });

  if (referralLink) {
    const setting = await Setting.findOne();
    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY
        ? setting.STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY
    );
    if (referralLink.email === application.email) {
      if (referralLink.credit > 0) {
        const paymentIntent = await stripe.paymentIntents.create({
          amount:
            application.amount >= referralLink.credit + 0.5
              ? (application.amount - referralLink.credit) * 100
              : 0.5 * 100,
          currency: application.currency,
          automatic_payment_methods: {
            enabled: true,
          },
        });
        return res.json({
          status: true,
          credit: referralLink.credit,
          clientSecret: paymentIntent.client_secret,
        });
      } else {
        return res.json({
          status: true,
          credit: 0,
        });
      }
    } else {
      if (referralLink.sharedCount < 20) {
        const paymentIntent = await stripe.paymentIntents.create({
          amount:
            application.amount >= referralSetting.amount + 0.5
              ? (application.amount - referralSetting.amount) * 100
              : 0.5 * 100,
          currency: application.currency,
          automatic_payment_methods: {
            enabled: true,
          },
        });

        return res.json({
          status: true,
          credit: referralSetting.amount,
          clientSecret: paymentIntent.client_secret,
        });
      } else {
        return res.json({
          status: true,
          credit: 0,
        });
      }
    }
  } else {
    return res.json({
      status: false,
    });
  }
};

const applyPromoCode = async (req, res) => {
  try {
    const { id, promoCode, credit } = req.body;
    const application = await Application.findById(id);
    const referralLink = await ReferralLink.findOne({
      email: application.email,
      promoCode: promoCode,
    });
    if (referralLink) {
      await referralLink.update({
        credit: referralLink.credit - credit,
      });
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

const order = async (req, res) => {
  try {
    const { id, orderNumber, ref } = req.body;
    const isExist = await Transaction.find({
      orderId: orderNumber,
    }).count();

    if (isExist) {
      let ipAddr = req.headers["x-forwarded-for"];
      ipAddr = "94.3.217.91"; // UK
      const { data } = await axios.get(`http://ip-api.com/json/${ipAddr}`);
      const code = data.countryCode;

      let currency = "usd";
      if (code == "GB") {
        currency = "gbp";
      } else if (checkInEuropean(code)) {
        currency = "eur";
      } else if (code == "CA") {
        currency = "cad";
      } else {
        currency = "usd";
      }
      const country = getCountryCodeFromCurrency(currency);
      const referralSetting = await ReferralSetting.findOne({
        country: country,
      });
      const application = await Application.findById(id);
      let referralLink = await ReferralLink.findOne({
        email: application.email,
      });

      res.json({
        status: true,
        referralSetting: referralSetting,
        referralLink: referralLink,
        msg: `You have already proceeded this payment.`,
      });
    } else {
      const day = getDay();
      const time = moment().format("HH:mm");
      const assignment = await AutoAssignment.findOne({
        days: { $in: day },
        fromTime: {
          $lte: time,
        },
        toTime: {
          $gt: time,
        },
      });
      const setting = await Setting.findOne();
      let application;
      if (setting.IS_AUTO_ASSIGNMENT && assignment) {
        application = await Application.findByIdAndUpdate(id, {
          orderNumber: orderNumber,
          staff: assignment.staff,
          assignedAt: Date.now(),
          isPaid: true,
          status: 5,
        });
      } else {
        application = await Application.findByIdAndUpdate(id, {
          orderNumber: orderNumber,
          isPaid: true,
          status: 4,
        });
      }
      // generate transaction
      await Transaction.create({
        orderId: orderNumber,
        firstName: application.persons[0].firstName,
        lastName: application.persons[0].lastName,
        email: application.email,
        application: application._id,
        amount: application.amount,
      });
      //  qr code generate
      let qrcodeFileName = `qrcode_${Date.now()}.png`;
      await qrcode.toFile(`uploads/qrcodes/${qrcodeFileName}`, id);
      let barcodeFileName = `barcode_${Date.now()}.png`;
      let barcodeBuffer = await bwipjs.toBuffer({
        bcid: "code128",
        text: id,
        scale: 3,
        height: 10,
        includetext: false,
        textxalign: "center",
      });
      fs.writeFileSync(`uploads/barcodes/${barcodeFileName}`, barcodeBuffer);
      application = await Application.findById(id).populate([
        {
          path: "persons.visaType",
          populate: {
            path: "stay_duration",
          },
        },
        {
          path: "persons.travelType",
        },
        {
          path: "mission",
        },
      ]);

      const logoUrl = `${process.env.BASE_URL}/images/logo.png`;

      let html = `
                <html lang="en">
                    <head>
                        <meta charset="UTF-8">
                        <meta http-equiv="X-UA-Compatible" content="IE=edge">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>PDF</title>
                        <link rel="preconnect" href="https://fonts.googleapis.com">
                        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                        <link href="https://fonts.googleapis.com/css2?family=Rubik&family=Saira+Extra+Condensed&display=swap" rel="stylesheet">
                        <style>
                            html { -webkit-print-color-adjust: exact; }
                            * {font-family: 'Rubik', sans-serif;font-family: 'Saira Extra Condensed', sans-serif;}
                            body {margin: 0px;}
                            .pdf-container {height: 100vh; max-width: calc(100vh * 0.70744);} 
                            .header {display: flex;justify-content: space-between;align-items: center; padding-top: 10px; border-bottom: 2px solid #D9D9D9;position: relative;padding: 8px;}
                            .header .corp-map {position: absolute;left: calc(50% - 80px);width: 160px;height: 150px;z-index: 1;}
                            .header .left-header, .header .right-header {z-index: 2;}
                            .header .left-header .left-top-header {display: flex;justify-content: center;align-items: center;margin-bottom: 20px;}
                            .header .left-header .corp-logo {height: 62px; margin-top: 2px;margin-right: 20px;}
                            .header .left-header h3.corp-brand {font-size: 18px;line-height: 1;color: #62686c;font-weight: 700;margin-top: 5px;margin-bottom: 5px;}
                            .header .left-header p {margin-top: 0;margin-bottom: 0;}
                            .header .left-header .left-bottom-header p {font-size: 16px;color: #000000;}
                            .header .right-header .qrcode {width: 140;height: 140px;border-radius: 14px;}
                            .content {padding: 15px 15px;}
                            .photo-display-section {display: flex;justify-content: space-between; align-items: center; border-bottom: 1px solid #D9D9D9; padding-top: 30px; padding-bottom: 30px;}
                            .photo-display-section .photo-wrapper {display: inline-block;}
                            .photo-display-section .photo-wrapper > .photo-wrap {display: inline-block;padding: 2px;border: 1px solid #000000;font-size: 0;}
                            .photo-display-section .photo-wrapper .passport-photo {width: 140px;height: 170px;}
                            .photo-display-section .photo-wrapper > .applicant-name {width: 140px;text-align: center;font-weight: bold;font-size: 16px;line-height: 20px;margin-bottom: 10px;}
                            .photo-display-section .notification {font-size: 22px;padding: 20px;color: #F44336;flex-basis: 327px;margin-top: -35px;}
                            .photo-section {display:grid; grid-template-columns:repeat(3, 1fr);  border-bottom: 1px solid #D9D9D9; padding-top: 30px; padding-bottom: 30px;}
                            .photo-section .photo-wrapper {display: inline-block;}
                            .photo-section .photo-wrapper > .photo-wrap {display: inline-block;padding: 2px;border: 1px solid #000000;font-size: 0;}
                            .photo-section .photo-wrapper .passport-photo {width: 140px;height: 170px;}
                            .photo-section .photo-wrapper > .applicant-name {width: 140px;text-align: center;font-weight: bold;font-size: 16px;line-height: 20px;margin-bottom: 10px;}
                            .photo-section .photo-wrapper > .applicant-number {width: 160px;text-align: center;font-weight: bold;font-size: 14px;line-height: 20px;margin-bottom: 10px;}
                            .photo-section .notification {font-size: 22px;padding: 20px;color: #F44336;flex-basis: 327px;margin-top: -35px;}
                            .applicant-content {border-bottom: 2px solid #D9D9D9;}
                            .detail-section .detail-title {margin-bottom: 1rem;font-weight: bold;font-size: 20px;line-height: 22px;}
                            .detail-section table {border-collapse: collapse;width: 100%;border: 1px solid #EEEEEE;}
                            .detail-section table tr {border: 1px solid #EEEEEE;}
                            .detail-section table tr > td {font-size: 16px;line-height: 20px;padding: 8px;}
                            .detail-section table tr:nth-child(odd) {background-color: #EEEEEE;}
                            .detail-section table tr:nth-child(even) {background-color: #FAFAFA;}
                            .barcode-section {margin-top: 50px;margin-bottom: 4rem;}
                            .barcode-section > .barcode {width: 400px;height: 50px;margin-bottom: 15px;}
                            .barcode-section > .corp-name,.barcode-section > .created-time {font-size: 20px;line-height: 22px;margin-bottom: 5px;color: #2D2D2D;}
                            .footer {text-align: center;}
                            p {margin-top: 1px; margin-bottom: 1px;}
                        </style>
                    </head>
                    <body>`;

      html += `
        <div class="pdf-container">
        <div class="header">
                <div class="left-header">
                  <img src=${logoUrl} style="width: 100px"/>
                  <div><p class="corp-brand">Submitted Visa Application Form</p></div>
                </div>  
                <div class="right-header">
                    <p>Date: ${moment().format(
                      "MM/DD/YYYY"
                    )}</p><p>Application ID: ${application._id}</p>
                  </div>
            </div>
            <div class="content">
                <div style="display: grid; grid-template-columns: 1fr 3fr; ">
                  <p>Number of Applicants:</p><p>2</p>
                  <p>Type of Requested Visa</p><p>${
                    application.persons[0].visaType.name
                  } - ${application.persons[0].visaType.stay_duration.name}</p>
                </div>
                <div class="photo-display-section">
                    <div class="photo-wrapper" style="margin-left: 47px">
                        <div class="applicant-number">
                          Applicant No:1/${application.persons.length}
                        </div>
                        <div class="photo-wrap"><img src="${
                          process.env.BASE_URL
                        }/uploads/personal_photos/${
        application.persons[0].personalPhoto
      }" class="passport-photo"/>
                        </div>
                        <div class="applicant-name">${
                          application.persons[0].firstName
                        } ${application.persons[0].lastName}</div>
                    </div>
                    <div class="notification" style="border: 1px solid red; margin-right: 47px">
                        Please note that this is not a Visa or permission to enter Iran, this is just a recepit for the application your made.
                    </div>
                </div>`;

      for (let i = 1; i < application.persons.length; i++) {
        if (i == 1) html += `<div class="photo-section">`;
        if (i == 4) {
          html += `</div>
                    <div class="photo-section">`;
        }
        if (i == 7) {
          html += `</div>
                    <div class="photo-section" style="margin-top: 100px">`;
        }
        html += `<div style="display: flex; justify-content: center;">
                      <div class="photo-wrapper">
                        <div class="applicant-number">
                          Applicant No:${i + 1}/${application.persons.length}
                        </div>
                        <div class="photo-wrap"><img src="${req.protocol}://${
          req.headers.host
        }/uploads/personal_photos/${
          application.persons[i].personalPhoto
        }" class="passport-photo"/>
                        </div>
                        <div class="applicant-name">${
                          application.persons[i].firstName
                        } ${application.persons[i].lastName}
                        </div>
                      </div>
                    </div>`;
      }
      if (application.persons.length > 1) html += `</div>`;
      html += `
                    <div style="background-color: #EAEAEA; margin-top: 50px;">
                      <div style="padding: 20px 20px;">
                        <p style="font-weight: 700; font-size: 16px;">What next?</p>
                        <p><br />No further action is required on your part. We will keep you informed of the status of your
                          application through email and SMS within 3 - 5 working days for Authorizatin code or 10 working days
                          for Visa application.<br /><br />
                          Thank you for choosing our services. If you have any further queries, please do not hesitate to contact us.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>`;

      html += `   
                    </body>
                </html>`;
      let output = await htmlToPdf.generatePdf(
        { content: html },
        { format: "A4" }
      );
      let pdfFileName = `pdf_${Date.now()}.pdf`;
      fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

      let attachment = fs
        .readFileSync(`uploads/pdfs/${pdfFileName}`)
        .toString("base64");

      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );
      const confirmEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../templates/confirmEmail.ejs"),
        "utf-8"
      );
      const confirmParams = {
        logoUrl: logoUrl,
        isAgent: false,
        applicationId: application._id,
        applicants: application.persons.length,
        amount: application.amount,
        currency: application.currency.toUpperCase(),
        submittedDate: moment().format("DD/MM/YYYY"),
        downloadLink: `${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
        contactUsLink: `${process.env.BASE_URL}/contact-us`,
      };
      const compiledConfirmEmailTemplate =
        handlebars.compile(confirmEmailTemplate);
      const confirmEmailHtml = compiledConfirmEmailTemplate(confirmParams);
      await sgMail.send({
        to: application.email,
        from:
          setting !== null && setting.SENDGRID_USER
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Your Application has been submitted successfully.",
        html: confirmEmailHtml,
        attachments: [
          {
            content: attachment,
            type: "application/pdf",
            filename: "attachment.pdf",
            disposition: "attachment",
          },
        ],
      });

      let referralLink = await ReferralLink.findOne({
        email: application.email,
      });
      const country = getCountryCodeFromCurrency(application.currency);
      const referralSetting = await ReferralSetting.findOne({
        country: country,
      });

      if (ref !== "null" && referralLink == null) {
        let invitedReferralLink = await ReferralLink.findOne({
          referralCode: ref,
        });

        let invitedReferralSetting = await ReferralSetting.findOne({
          country: invitedReferralLink.country,
        });
        await ReferralLink.findByIdAndUpdate(invitedReferralLink._id, {
          sharedCount: invitedReferralLink.sharedCount + 1,
          credit: invitedReferralLink.credit + invitedReferralSetting.amount,
        });

        const referralCreditEmailTemplate = fs.readFileSync(
          path.join(__dirname, "../templates/referralCreditEmail.ejs"),
          "utf-8"
        );
        const referralCreditParams = {
          logoUrl: logoUrl,
          clientName: invitedReferralLink.clientName,
          credit: `${getCurrencySymbolFromCountry(
            invitedReferralLink.country
          )}${invitedReferralLink.credit + invitedReferralSetting.amount}`,
          promoCode: invitedReferralLink.promoCode,
          checkBalanceUrl: `${process.env.BASE_URL}/check-balance`,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
        const compiledReferralCreditEmailTemplate = handlebars.compile(
          referralCreditEmailTemplate
        );
        const referralCreditEmailHtml =
          compiledReferralCreditEmailTemplate(referralCreditParams);

        await sgMail.send({
          to: invitedReferralLink.email,
          from:
            setting !== null && setting.SENDGRID_USER
              ? setting.SENDGRID_USER
              : process.env.SENDGRID_USER,
          subject: `Your Referral Credit Update!`,
          html: referralCreditEmailHtml,
        });
      }
      // generate referral link

      if (referralLink == null && referralSetting.status) {
        referralLink = await ReferralLink.create({
          referralCode: randomCode(),
          clientName: `${application.persons[0].firstName} ${application.persons[0].lastName}`,
          email: application.email,
          promoCode: randomCode(),
          sharedCount: 0,
          credit: 0,
          country: country,
        });

        const referralEmailTemplate = fs.readFileSync(
          path.join(__dirname, "../templates/referralEmail.ejs"),
          "utf-8"
        );
        const referralParams = {
          logoUrl: logoUrl,
          clientName: `${application.persons[0].firstName} ${application.persons[0].lastName}`,
          referralCode: referralLink.referralCode,
          promoCode: referralLink.promoCode,
          amount: `${getCurrencySymbol(application.currency)}${
            referralSetting.amount
          }`,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
        const compiledReferralEmailTemplate = handlebars.compile(
          referralEmailTemplate
        );
        const referralEmailHtml = compiledReferralEmailTemplate(referralParams);

        await sgMail.send({
          to: application.email,
          from:
            setting !== null && setting.SENDGRID_USER
              ? setting.SENDGRID_USER
              : process.env.SENDGRID_USER,
          subject: `Earn ${getCurrencySymbol(application.currency)}${
            referralSetting.amount
          } for Every Successful Referral!`,
          html: referralEmailHtml,
        });
      }
      // SEND SMS
      const twilio = require("twilio")(
        setting !== null && setting.TWILIO_API_KEY !== ""
          ? setting.TWILIO_API_KEY
          : process.env.TWILIO_API_KEY,
        setting !== null && setting.TWILIO_API_SECRET_KEY
          ? setting.TWILIO_API_SECRET_KEY
          : process.env.TWILIO_API_SECRET_KEY
      );
      try {
        await twilio.messages.create({
          body: `Your Visa Application ${application._id} has been submitted successfully, You wil receive an email shortly with details of your application, please allow 10 days before tracking your application.\n\rVisa Application Form the following url. ${process.env.BASE_URL}/uploads/pdfs/${pdfFileName}`,
          from: `+${
            setting !== null && setting.TWILIO_PHONE
              ? setting.TWILIO_PHONE
              : process.env.TWILIO_PHONE
          }`,
          to: `+${application.phone}`,
        });
      } catch (err) {
        console.log(err.message);
      }

      await Application.findByIdAndUpdate(id, { pdf: pdfFileName });

      res.json({
        status: true,
        referralSetting: referralSetting,
        referralLink: referralLink,
        msg: `Your Application has been submitted successfully. Please check your email.`,
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const cancel = async (req, res) => {
  let { id } = req.body;
  let application = await Application.findById(id);
  for (person of application.persons) {
    if (
      person.passportPhoto &&
      fs.existsSync(`uploads/passport_photos/${person.passportPhoto}`)
    ) {
      fs.unlinkSync(`uploads/passport_photos/${person.passportPhoto}`);
    }
    if (
      person.personalPhoto &&
      fs.existsSync(`uploads/personal_photos/${person.personalPhoto}`)
    ) {
      fs.unlinkSync(`uploads/personal_photos/${person.personalPhoto}`);
    }
  }
  await application.delete();
  res.json({
    status: true,
    msg: "Because you cancelled the payment transaction, the application was deleted automatically.",
  });
};

const getApplication = async (req, res) => {
  const { id } = req.params;
  const application = await Application.findById(id);
  const admins = await User.find({
    $or: [
      {
        role: "super_admin",
      },
      {
        role: "admin",
        status: true,
      },
    ],
  });
  res.json({
    application,
    admins,
  });
};

const checkInEuropean = (code) => {
  const idx = europeanCountries.findIndex((country) => country.code == code);
  if (idx == -1) {
    return false;
  } else {
    return true;
  }
};

const getCurrency = async (req, res) => {
  let ipAddr = req.headers["x-forwarded-for"];
  // ipAddr = "94.3.217.91"; // UK
  // ipAddr = '104.160.16.32'; // European
  // ipAddr = '100.42.240.15'; // Canada
  const { data } = await axios.get(`http://ip-api.com/json/${ipAddr}`);
  const code = data.countryCode;

  let currency = "usd";
  if (code == "GB") {
    currency = "gbp";
  } else if (checkInEuropean(code)) {
    currency = "eur";
  } else if (code == "CA") {
    currency = "cad";
  } else {
    currency = "usd";
  }
  res.json({ currency });
};

const getPaymentInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const application = await Application.findById(id);
    const setting = await Setting.findOne();
    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY
        ? setting.STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount: application.amount * 100,
      currency: application.currency,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    res.json({
      status: true,
      application: application,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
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

const trackApplication = async (req, res) => {
  const { phone, passportNo } = req.query;
  const application = await Application.findOne({
    by: "global",
    phone: phone,
    "persons.passportNumber": passportNo,
    createdAt: { $gte: new Date("2024-12-18") },
  }).sort({ createdAt: 1 });
  return res.json(application);
};

module.exports = {
  init,
  getVisaTypes,
  getVisaPrices,
  getAgentVisaPrices,
  getTravelTypes,
  extractData,
  create,
  update,
  validPromoCode,
  applyPromoCode,
  order,
  cancel,
  getApplication,
  getCurrency,
  getPaymentInfo,
  fetchPromocodeByReferralCode,
  trackApplication,
};
