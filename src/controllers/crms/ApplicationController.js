const fs = require("fs");
const path = require("path");
const uniqid = require("uniqid");
const archiver = require("archiver");
const sharp = require("sharp");
const qrcode = require("qrcode");
const bwipjs = require("bwip-js");
const htmlToPdf = require("html-pdf-node");
const moment = require("moment");
const sgMail = require("@sendgrid/mail");
const handlebars = require("handlebars");
const mongoose = require("mongoose");
const { checkUserBalance } = require("../../services/utility");
const Setting = require("../../models/Setting");
const User = require("../../models/User");
const Application = require("../../models/Application");
const Transaction = require("../../models/Transaction");
const VisaType = require("../../models/VisaType");
const AgentVisaPrice = require("../../models/AgentVisaPrice");
const VisaPrice = require("../../models/VisaPrice");
const TravelType = require("../../models/TravelType");
const VisaDuration = require("../../models/VisaDuration");
const Occupation = require("../../models/Occupation");
const Mission = require("../../models/Mission");
const Logo = require("../../models/Logo");
const Communication = require("../../models/Communication");
const EmailReceipt = require("../../models/EmailReceipt");
const SMSReceipt = require("../../models/SMSReceipt");
const ScheduledEmail = require("../../models/ScheduledEmail");
const ScheduledSMS = require("../../models/ScheduledSMS");
const GlobalContact = require("../../models/GlobalContact");
const GlobalCommunication = require("../../models/GlobalCommunication");
const AutoAssignment = require("../../models/AutoAssignment");
const CountryModel = require("../../models/Country");
const ApplicationExchangeRate = require("../../models/ApplicationExchangeRate");
const ActionLog = require("../../models/ActionLog");
const countriesInEurope = require("../../services/countriesInEurope.json");

const init = async (req, res) => {
  let { categoryId, country } = req.query;
  let visaTypes = [];
  const visaPrices = await AgentVisaPrice.find({
    category: categoryId,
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
    if (visaPrice.visaType) {
      const _visaPrice = await AgentVisaPrice.findOne({
        visaType: visaPrice.visaType._id,
        category: categoryId,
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
          price: visaPrice.price,
        });
      } else {
        visaTypes.push({
          ..._visaPrice.visaType,
          price: _visaPrice.price,
        });
      }
    }
  }

  const countries = await CountryModel.find({ status: true }).sort({ name: 1 });
  const travelTypes = await TravelType.find();
  const visaDurations = await VisaDuration.find();
  const occupations = await Occupation.find();
  const missions = await Mission.find();

  return res.json({
    countries,
    visaTypes,
    travelTypes,
    visaDurations,
    occupations,
    missions,
  });
};

const fetch = async (req, res) => {
  let {
    userId,
    from,
    to,
    by,
    isArchived,
    assign,
    status,
    search,
    staff,
    agent,
    page,
    pageSize,
  } = req.query;

  let user = await User.findById(userId);
  let applications = [];
  let unreadNums = 0;
  const skip = (page - 1) * pageSize;
  let total = 0;
  let query = {
    $and: [
      {
        by: by,
      },
      {
        createdAt: {
          $gte: from,
          $lte: to,
        },
      },
      {
        status: {
          $nin: [7, 8],
        },
      },
      {
        $or: [
          {
            isDeleted: undefined,
          },
          {
            isDeleted: false,
          },
        ],
      },
      {
        $or: [
          {
            orderNumber: new RegExp(search, "i"),
          },
          {
            "persons.passportNumber": new RegExp(search, "i"),
          },
          {
            "persons.firstName": new RegExp(search, "i"),
          },
          {
            "persons.lastName": new RegExp(search, "i"),
          },
          {
            amount: isNaN(Number(search)) ? 0 : Number(search),
          },
        ],
      },
    ],
  };

  let populate = [
    {
      path: "agent",
      populate: {
        path: "currency",
      },
    },
    {
      path: "prevStaff",
    },
    {
      path: "persons.travelType",
    },
    {
      path: "persons.visaType",
      populate: {
        path: "stay_duration",
      },
    },
    {
      path: "persons.occupation",
    },
    {
      path: "mission",
    },
    {
      path: "staff",
    },
  ];

  if (status !== "all") {
    query["$and"].push({ status: status });
  }

  if (user.role === "super_admin") {
    if (assign == "unassigned") {
      query["$and"].push({
        staff: undefined,
      });
    } else if (assign == "assigned") {
      query["$and"].push({
        staff: { $ne: undefined },
      });
    }
    if (isArchived == "true") {
      query["$and"].push({ archivedBySuperAdmin: userId });
    } else {
      query["$and"].push({ archivedBySuperAdmin: { $ne: userId } });
    }
    if (staff !== null && typeof staff !== "undefined" && staff !== "all") {
      query["$and"].push({ staff: staff });
    }
    if (agent != null && typeof agent !== "undefined" && agent !== "all") {
      query["$and"].push({ agent: agent });
    }
    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate(populate)
      .lean();
    total = await Application.find(query).count();

    if (!Object.keys(query["$and"]).includes("staff")) {
      query["$and"].push({ staff: undefined });
    }
    unreadNums = await Application.find(query).select({ _id: 1 }).count();
  } else if (user.role === "admin") {
    if (assign == "unassigned") {
      query["$and"].push({
        staff: undefined,
      });
    } else if (assign == "assigned") {
      query["$and"].push({
        staff: { $ne: undefined },
      });
    }
    if (isArchived == "true") {
      query["$and"].push({ archivedByAdmin: userId });
    } else {
      query["$and"].push({ archivedByAdmin: { $ne: userId } });
    }
    if (staff != null && typeof staff != "undefined" && staff !== "all") {
      query["$and"].push({ staff: staff });
    }
    if (agent != null && typeof agent !== "undefined" && agent !== "all") {
      query["$and"].push({ agent: agent });
    }

    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate(populate)
      .lean();
    total = await Application.find(query).count();
    if (!Object.keys(query["$and"]).includes("staff")) {
      query["$and"].push({ staff: undefined });
    }
    unreadNums = await Application.find(query).select({ _id: 1 }).count();
  } else if (user.role === "treatment") {
    query["$and"].push({ staff: userId });
    if (isArchived == "true") {
      query["$and"].push({ archivedByTreatemt: userId });
    } else {
      query["$and"].push({ archivedByTreatment: { $ne: userId } });
    }

    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate(populate)
      .lean();
    total = await Application.find(query).count();
    query["$and"].push({ isReadByTreatment: false });
    unreadNums = await Application.find(query).select({ _id: 1 }).count();
  } else if (user.role === "staff") {
    let visaTypes = await VisaType.find({
      name: new RegExp(search, "i"),
    }).select({ _id: 1 });
    let visaTypeIds = visaTypes.map((visaType, idx) => visaType._id);
    let query = {
      $and: [
        {
          by: by,
        },
        {
          status: {
            $nin: [7, 8],
          },
        },
        {
          $or: [
            {
              isDeleted: undefined,
            },
            {
              isDeleted: false,
            },
          ],
        },
        {
          $or: [
            {
              orderNumber: new RegExp(search, "i"),
            },
            {
              "persons.passportNumber": new RegExp(search, "i"),
            },
            {
              "persons.firstName": new RegExp(search, "i"),
            },
            {
              "persons.lastName": new RegExp(search, "i"),
            },
            {
              amount: isNaN(Number(search)) ? 0 : Number(search),
            },
            {
              "persons.visaType": { $in: visaTypeIds },
            },
          ],
        },
      ],
    };
    query["$and"].push({ staff: userId });
    if (isArchived == "true") {
      query["$and"].push({ archivedByStaff: userId });
    } else {
      query["$and"].push({ archivedByStaff: { $ne: userId } });
    }
    if (status !== "all") {
      query["$and"].push({ status: status });
    }
    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate(populate)
      .lean();
    total = await Application.find(query).count();
    if (isArchived == "true") {
      query = {
        by: by,
        staff: userId,
        status: 5,
        archivedByStaff: userId,
        isDeleted: false,
      };
    } else {
      query = {
        by: by,
        status: 5,
        staff: userId,
        archivedByStaff: { $ne: userId },
        isDeleted: false,
      };
    }
    unreadNums = await Application.find(query).select({ _id: 1 }).count();
  } else if (user.role === "agent") {
    query["$and"].push({ agent: userId });
    if (isArchived == "true") {
      query["$and"].push({ archivedByAgent: userId });
    } else {
      query["$and"].push({ archivedByAgent: { $ne: userId } });
    }
    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate(populate)
      .lean();
    total = await Application.find(query).count();
  }
  try {
    if (by == "global")
      for (let i = 0; i < applications.length; i++) {
        const personInfo = applications[i]["persons"][0];
        let _country,
          _dependOnNationality = true;
        if (
          moment(applications[i].createdAt).isAfter(moment("2024-01-28 09:50"))
        ) {
          _dependOnNationality = true;
          _country = personInfo?.nationality;
        } else {
          _dependOnNationality = false;
          _country = personInfo?.passportIssuer;
        }
        let code = "uk";
        if (personInfo?.passportIssuer == "can") {
          code = "ca";
        } else if (
          countriesInEurope.find(
            (country) => country.abbreviation == personInfo?.passportIssuer
          )
        ) {
          code = "eu";
        } else {
          code = "uk";
        }

        let personVisaPrice = await VisaPrice.find({
          country: /^(xxa|xxb|x3b)$/.test(_country)
            ? `${_country}-${code}`
            : _country,
          visaType: personInfo?.visaType?._id,
          status: true,
        });

        if (personVisaPrice.length > 0)
          applications[i] = {
            ...applications[i],
            visaPrice: personVisaPrice,
            dependOnNationality: _dependOnNationality,
          };
        else {
          personVisaPrice = await VisaPrice.find({
            country: "default",
            visaType: personInfo?.visaType?._id,
            status: true,
          });
          applications[i] = {
            ...applications[i],
            visaPrice: personVisaPrice,
            dependOnNationality: _dependOnNationality,
          };
        }
      }
  } catch (err) {
    console.log(err.message);
  }
  try {
    if (by == "agent")
      for (let i = 0; i < applications.length; i++) {
        const personInfo = applications[i]["persons"][0];
        let _country,
          _dependOnNationality = true;
        if (
          moment(applications[i].createdAt).isAfter(moment("2024-01-28 09:50"))
        ) {
          _dependOnNationality = true;
          _country = personInfo?.nationality;
        } else {
          _dependOnNationality = false;
          _country = personInfo?.passportIssuer;
        }
        let _categoryId = applications[i]?.agent?.category;
        let _visaType = personInfo?.visaType?._id;
        let code = "uk";
        if (personInfo?.passportIssuer == "can") {
          code = "ca";
        } else if (
          countriesInEurope.find(
            (country) => country.abbreviation == personInfo?.passportIssuer
          )
        ) {
          code = "eu";
        } else {
          code = "uk";
        }
        let prices = await AgentVisaPrice.find({
          visaType: _visaType?._id,
          category: _categoryId,
          country: /^(xxa|xxb|x3b)$/.test(_country)
            ? `${_country}-${code}`
            : _country,
        });

        if (prices.length > 0)
          applications[i] = {
            ...applications[i],
            visaPrice: prices,
            dependOnNationality: _dependOnNationality,
          };
        else {
          _country = "default";
          prices = await AgentVisaPrice.find({
            visaType: _visaType?._id,
            category: _categoryId,
            country: _country,
          });
          applications[i] = {
            ...applications[i],
            visaPrice: prices,
            dependOnNationality: _dependOnNationality,
          };
        }
      }
  } catch (err) {
    console.log("agent error", err);
  }

  res.json({
    applications,
    total,
    unreadNums,
  });
};

const fetchByStatus = async (req, res) => {
  const { userId, status, search, by, page, pageSize } = req.query;

  const user = await User.findById(userId);
  let applications = [];
  const skip = (page - 1) * pageSize;
  let total = 0;
  if (user.role === "staff" || user.role === "treatment") {
    let query = {
      staff: userId,
      status: status,
      $or: [
        {
          orderNumber: new RegExp(search, "i"),
        },
        {
          "persons.passportNumber": new RegExp(search, "i"),
        },
        {
          "persons.firstName": new RegExp(search, "i"),
        },
        {
          "persons.lastName": new RegExp(search, "i"),
        },
        {
          amount: isNaN(Number(search)) ? 0 : Number(search),
        },
      ],
    };
    if (by) {
      query["by"] = by;
    }
    applications = await Application.find(query)
      .sort({ status: 1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate([
        {
          path: "agent",
          populate: {
            path: "currency",
          },
        },
        {
          path: "staff",
        },
        {
          path: "prevStaff",
        },
        {
          path: "persons.visaType",
        },
        {
          path: "mission",
        },
        {
          path: "cancellingReadUser",
        },
        {
          path: "cancelledReadUser",
        },
      ])
      .lean();
    total = await Application.find(query).count();
  } else if (user.role === "agent") {
    let query = {
      agent: userId,
      status: status,
      $or: [
        {
          "persons.passportNumber": new RegExp(search, "i"),
        },
        {
          "persons.firstName": new RegExp(search, "i"),
        },
        {
          "persons.lastName": new RegExp(search, "i"),
        },
        {
          amount: isNaN(Number(search)) ? 0 : Number(search),
        },
      ],
    };
    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate([
        {
          path: "agent",
          populate: {
            path: "currency",
          },
        },
        {
          path: "staff",
        },
        {
          path: "prevStaff",
        },
        {
          path: "persons.visaType",
        },
        {
          path: "mission",
        },
        {
          path: "cancellingReadUser",
        },
        {
          path: "cancelledReadUser",
        },
      ])
      .lean();
    total = await Application.find(query).count();
  } else {
    let query = {
      status: status,
      $or: [
        {
          orderNumber: new RegExp(search, "i"),
        },
        {
          "persons.passportNumber": new RegExp(search, "i"),
        },
        {
          "persons.firstName": new RegExp(search, "i"),
        },
        {
          "persons.lastName": new RegExp(search, "i"),
        },
        {
          amount: isNaN(Number(search)) ? 0 : Number(search),
        },
      ],
    };
    if (by) query["by"] = by;
    applications = await Application.find(query)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(Number(pageSize))
      .populate([
        {
          path: "agent",
          populate: {
            path: "currency",
          },
        },
        {
          path: "staff",
        },
        {
          path: "prevStaff",
        },
        {
          path: "persons.visaType",
        },
        {
          path: "mission",
        },
        {
          path: "cancellingReadUser",
        },
        {
          path: "cancelledReadUser",
        },
      ])
      .lean();
    total = await Application.find(query).count();
  }

  for (let i = 0; i < applications.length; i++) {
    let dependOnNationality = true;
    if (moment(applications[i].createdAt).isAfter(moment("2024-01-28 09:50"))) {
      dependOnNationality = true;
    } else {
      dependOnNationality = false;
    }

    applications[i] = {
      ...applications[i],
      dependOnNationality: dependOnNationality,
    };
  }

  res.json({
    applications: applications,
    total: total,
  });
};

const fetchById = async (req, res) => {
  let { id } = req.params;
  let application = await Application.findById(id).populate([
    {
      path: "agent",
      populate: {
        path: "currency",
      },
    },
    {
      path: "staff",
    },
  ]);
  res.json(application);
};

const isProgressApplication = async (passportNumber) => {
  const cnt = await Application.find({
    "persons.passportNumber": passportNumber,
    status: {
      $nin: [1, 2, 8],
    },
    isDeleted: false,
  }).count();
  if (cnt > 0) {
    return true;
  } else {
    return false;
  }
};

const create = async (req, res) => {
  try {
    let data = req.body;
    let user = await User.findById(data.agentId).populate("currency");
    let rate = 1;
    const exchangeRate = await ApplicationExchangeRate.findOne({
      baseCurrency: "GBP",
      currency: user.currency.name,
    });
    if (exchangeRate) {
      rate = exchangeRate.rate;
    }

    if (user.category !== undefined) {
      const isProgress = await isProgressApplication(data.passportNumber[0]);
      if (isProgress) {
        return res.json({
          status: false,
          msg: "There is already an application been submitted and it's under progress.",
        });
      } else {
        let personalPhotoFlag = 0;
        let personalPhotoTextFlag = 0;
        let passportPhotoFlag = 0;
        let passportPhotoTextFlag = 0;
        let residentialPermitFlag = 0;
        let residentialPermitTextFlag = 0;
        let extendedPassportStickerFlag = 0;
        let extendedPassportStickerTextFlag = 0;
        let personalPhoto = null;
        let passportPhoto = null;
        let residentialPermit = null;
        let extendedPassportSticker = null;
        let persons = [];
        let amount = 0;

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
          let visaPrice = await AgentVisaPrice.findOne({
            visaType: mongoose.Types.ObjectId(data.visaType[i]),
            category: user.category,
            country: !/^(xxa|xxb|x3b)$/.test(data.nationality[i])
              ? data.nationality[i]
              : `${data.nationality[i]}-${code}`,
          });
          if (visaPrice === null) {
            visaPrice = await AgentVisaPrice.findOne({
              visaType: mongoose.Types.ObjectId(data.visaType[i]),
              category: user.category,
              country: "default",
            });
          }
          if (visaPrice !== null) {
            amount += Number(visaPrice.price) * rate;
          }
          if (data.isPersonalPhoto && data.isPersonalPhoto[i] == "true") {
            let file = req.files["personalPhoto[]"][personalPhotoFlag];
            let filename = path.parse(file.filename).name + ".jpg";
            await sharp(file.path)
              .resize(400, 600, { fit: "fill" })
              .jpeg({ quality: 90 })
              .toFile(
                path.resolve(file.destination, "personal_photos", filename)
              );
            fs.unlinkSync(file.path);
            personalPhoto = filename;
            personalPhotoFlag++;
          } else {
            personalPhoto = data.personalPhoto[personalPhotoTextFlag] ?? null;
            personalPhotoTextFlag++;
          }

          if (data.isPassportPhoto && data.isPassportPhoto[i] == "true") {
            let file = req.files["passportPhoto[]"][passportPhotoFlag];
            let filename = path.parse(file.filename).name + ".jpg";
            await sharp(file.path)
              .resize(800, 600, { fit: "fill" })
              .jpeg({ quality: 90 })
              .toFile(
                path.resolve(file.destination, "passport_photos", filename)
              );
            fs.unlinkSync(file.path);
            passportPhoto = filename;
            passportPhotoFlag++;
          } else {
            passportPhoto = data.passportPhoto[passportPhotoTextFlag] ?? null;
            passportPhotoTextFlag++;
          }

          if (
            data.isResidentialPermit &&
            data.isResidentialPermit[i] == "true"
          ) {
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
            residentialPermit =
              data.residentialPermit[residentialPermitTextFlag] ?? null;
            residentialPermitTextFlag++;
          }

          if (
            data.isExtendedPassportSticker &&
            data.isExtendedPassportSticker[i] == "true"
          ) {
            let file =
              req.files["extendedPassportSticker[]"][
                extendedPassportStickerFlag
              ];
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
            extendedPassportSticker =
              data.extendedPassportSticker[extendedPassportStickerTextFlag] ??
              null;
            extendedPassportStickerTextFlag++;
          }

          let person = {
            firstName: data.firstName[i],
            lastName: data.lastName[i],
            fatherName: data.fatherName[i],
            birthday: data.birthday[i],
            nationality: data.nationality[i],
            prevNationality: data.prevNationality[i],
            passportIssuer: data.passportIssuer[i],
            visaType: data.visaType[i],
            passportNumber: data.passportNumber[i],
            expireDate: data.expireDate[i],
            personalPhoto: personalPhoto,
            passportPhoto: passportPhoto,
            residentialPermit: residentialPermit,
            extendedPassportSticker: extendedPassportSticker,
          };
          persons.push(person);
        }
        if (checkUserBalance(user, Number(amount))) {
          await user.update({
            credit: Number(user.credit) - Number(amount),
          });
          await ActionLog.create({
            agent: user._id,
            type: "APPLY_VISA",
            price: -Number(amount),
            previousCredit: Number(user.credit),
            availableCredit: Number(user.credit) - Number(amount),
          });
          // check the auto assignment
          let application;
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
          if (setting.IS_AUTO_ASSIGNMENT && assignment) {
            application = await Application.create({
              mission: data.mission,
              amount: amount,
              persons: persons,
              by: "agent",
              agent: user._id,
              staff: assignment.staff,
              assignedAt: Date.now(),
              isPaid: true,
              status: 5,
              noteByUser: data.noteByUser,
            });
          } else {
            application = await Application.create({
              mission: data.mission,
              amount: amount,
              persons: persons,
              by: "agent",
              agent: user._id,
              isPaid: true,
              status: 4,
              noteByUser: data.noteByUser,
            });
          }

          let qrcodeFileName = `qrcode_${Date.now()}.png`;
          await qrcode.toFile(
            `uploads/qrcodes/${qrcodeFileName}`,
            application._id.toString()
          );
          let barcodeFileName = `barcode_${Date.now()}.png`;
          let barcodeBuffer = await bwipjs.toBuffer({
            bcid: "code128",
            text: application._id.toString(),
            scale: 3,
            height: 10,
            includetext: false,
            textxalign: "center",
          });
          fs.writeFileSync(
            `uploads/barcodes/${barcodeFileName}`,
            barcodeBuffer
          );
          application = await Application.findById(application._id).populate([
            "persons.visaType",
            "persons.travelType",
            "mission",
          ]);
          const logo = await Logo.findOne({ type: "email" });
          const logoUrl = logo
            ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
            : `${process.env.BASE_URL}/images/logo.png`;

          let html = `
                        <html lang="en">
                            <head>
                                <meta charset="UTF-8">
                                <meta http-equiv="X-UA-Compatible" content="IE=edge">
                                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                                <title>PDF</title>
                                <style>
                                    * {font-family: Montserrat;}
                                    body {margin: 0px;}
                                    .pdf-container {height: 100vh; max-width: calc(100vh * 0.70744);}
                                    .header {display: flex;justify-content: space-between;align-items: center;border-bottom: 2px solid #879196;position: relative;padding: 8px;}
                                    .header .corp-map {position: absolute;left: calc(50% - 80px);width: 160px;height: 150px;z-index: 1;}
                                    .header .left-header, .header .right-header {z-index: 2;}
                                    .header .left-header .left-top-header {display: flex;justify-content: center;align-items: center;margin-bottom: 20px;}
                                    .header .left-header .corp-logo {height: 62px;border: 1px solid #cccccc;margin-top: 2px;margin-right: 20px;}
                                    .header .left-header h3.corp-brand {font-size: 20px;line-height: 1;color: #62686c;font-weight: 700;margin-top: 5px;margin-bottom: 5px;}
                                    .header .left-header p {margin-top: 0;margin-bottom: 0;line-height: 1.2;font-weight: bold;color: #62686c;font-size: 18px;}
                                    .header .left-header .left-bottom-header p {font-size: 20px;color: #000000;}
                                    .header .right-header .qrcode {width: 140;height: 140px;border-radius: 14px;}
                                    .content {padding: 15px 15px;}
                                    .photo-section {display: flex;justify-content: space-between;align-items: center;}
                                    .photo-section .photo-wrapper {display: inline-block;}
                                    .photo-section .photo-wrapper > .photo-wrap {display: inline-block;padding: 2px;border: 1px solid #000000;font-size: 0;}
                                    .photo-section .photo-wrapper .passport-photo {width: 140px;height: 170px;}
                                    .photo-section .photo-wrapper > .applicant-name {width: 140px;text-align: center;font-weight: bold;font-size: 16px;line-height: 20px;margin-bottom: 10px;}
                                    .photo-section .notification {font-size: 22px;padding: 20px;color: #F44336;flex-basis: 327px;margin-top: -35px;}
                                    .detail-section .detail-title {margin-bottom: 1rem;font-weight: bold;font-size: 20px;line-height: 22px;}
                                    .detail-section table {border-collapse: collapse;width: 100%;border: 1px solid #EEEEEE;}
                                    .detail-section table tr {border: 1px solid #EEEEEE;}
                                    .detail-section table tr > td {font-size: 16px;line-height: 20px;padding: 8px;}
                                    .detail-section table tr:nth-child(odd) {background-color: #EEEEEE;}
                                    .detail-section table tr:nth-child(even) {background-color: #FAFAFA;}
                                    .barcode-section {margin-top: 70px;margin-bottom: 5rem;}
                                    .barcode-section > .barcode {width: 400px;height: 50px;margin-bottom: 15px;}
                                    .barcode-section > .corp-name,.barcode-section > .created-time {font-size: 20px;line-height: 22px;margin-bottom: 5px;color: #2D2D2D;}
                                    .footer {text-align: center;}
                                </style>
                            </head>
                            <body>`;
          for (let person of application.persons) {
            html += `
                            <div class="pdf-container">
                                <div class="header">
                                    <img src="${req.protocol}://${
              req.headers.host
            }/uploads/map.png" class="corp-map"/>
                                    <div class="left-header">
                                        <div class="left-top-header">
                                            <img class="corp-logo" src="${logoUrl}" style="max-width: 120px; height: auto; max-height: 100px; margin-top: 25px;"/>
                                            <div><h3 class="corp-brand">Submitted Visa Application Form</h3></div>
                                        </div>
                                        <div class="left-bottom-header"><p>Date: ${moment().format(
                                          "MM/DD/YYYY"
                                        )}</p><p>Application ID: ${
              application._id
            }</p></div>
                                    </div>
                                    <div class="right-header"><img class="qrcode" src="${
                                      req.protocol
                                    }://${
              req.headers.host
            }/uploads/qrcodes/${qrcodeFileName}"/></div>
                                </div>
                                <div class="content">
                                    <div class="photo-section">
                                        <div class="photo-wrapper">
                                            <div class="photo-wrap"><img src="${
                                              req.protocol
                                            }://${
              req.headers.host
            }/uploads/personal_photos/${
              person.personalPhoto
            }" class="passport-photo"/></div>
                                            <div class="applicant-name">${
                                              person.firstName
                                            } ${person.lastName}</div>
                                        </div>
                                        <div class="notification">
                                            Please note that this is not a Visa or permission to enter Iran, this is just a receipt for the application you made.
                                        </div>
                                    </div>
                                    <div class="detail-section">
                                        <h4 class="detail-title">Application Details</h4>
                                        <table>
                                            <tr><td>Mission</td><td>${
                                              application.mission.name
                                            }</td></tr>
                                            <tr><td>Name</td><td>${
                                              person.firstName
                                            }</td></tr>
                                            <tr><td>Family Name</td><td>${
                                              person.lastName
                                            }</td></tr>
                                            <tr><td>Father's Name</td><td>${
                                              person.fatherName
                                            }</td></tr>
                                            <tr><td>DOB</td><td>${moment(
                                              person.birthday
                                            ).format("MM/DD/YYYY")}</td></tr>
                                            <tr><td>Passport No</td><td>${
                                              person.passportNumber
                                            }</td></tr>
                                            <tr><td>Expire Date</td><td>${moment(
                                              person.expireDate
                                            ).format("MM/DD/YYYY")}</td></tr>
                                            <tr><td>Type of Visa</td><td>${
                                              person.visaType.name
                                            }</td></tr>
                                        </table>
                                    </div>
                                    <div class="barcode-section">
                                        <img class="barcode" src="${
                                          req.protocol
                                        }://${
              req.headers.host
            }/uploads/barcodes/${barcodeFileName}"/>
                                        <div class="created-time">${moment(
                                          application.createdAt
                                        ).format("MM/DD/YYYY")}</div>
                                    </div>
                                </div>
                                <div class="footer"><div class="application-id" style="font-size: 20px; color: #000000;">${
                                  application._id
                                }</div></div>
                            </div>`;
          }
          html += `
                        </body>
                    </html>`;
          let output = await htmlToPdf.generatePdf(
            { content: html },
            { format: "A4" }
          );
          let pdfFileName = `pdf_${Date.now()}.pdf`;
          fs.writeFileSync(`uploads/pdfs/${pdfFileName}`, output);

          await Application.findByIdAndUpdate(application._id, {
            pdf: pdfFileName,
          });
          return res.json({
            status: true,
            amount: amount,
            id: application._id,
            msg: `The application has been submitted successfully.`,
          });
        } else {
          for (let person of persons) {
            if (
              fs.existsSync(`uploads/passport_photos/${person.passportPhoto}`)
            ) {
              fs.unlinkSync(`uploads/passport_photos/${passportPhoto}`);
            }
            if (fs.existsSync(`uploads/personal_photos/${personalPhoto}`)) {
              fs.unlinkSync(`uploads/personal_photos/${personalPhoto}`);
            }
          }

          return res.json({
            status: false,
            msg: "Your credit is insufficient to apply.",
          });
        }
      }
    } else {
      res.json({
        status: false,
        msg: "You need to assign category by admin.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const globalCreate = async (req, res) => {
  try {
    let data = req.body;
    let personalPhotoFlag = 0;
    let personalPhotoTextFlag = 0;
    let passportPhotoFlag = 0;
    let passportPhotoTextFlag = 0;
    let residentialPermitFlag = 0;
    let residentialPermitTextFlag = 0;
    let extendedPassportStickerFlag = 0;
    let extendedPassportStickerTextFlag = 0;
    let personalPhoto = null;
    let passportPhoto = null;
    let residentialPermit = null;
    let extendedPassportSticker = null;
    let persons = [],
      amount = 0;

    for (let i = 0; i < data.firstName.length; i++) {
      let visaPrice = await VisaPrice.findOne({
        visaType: mongoose.Types.ObjectId(data.visaType[i]),
        country: data.passportIssuer[i],
      });

      if (visaPrice == null) {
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
        personalPhoto = data.personalPhoto[personalPhotoTextFlag] ?? null;
        personalPhotoTextFlag++;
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
        passportPhoto = data.passportPhoto[passportPhotoTextFlag] ?? null;
        passportPhotoTextFlag++;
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
        residentialPermit =
          data.residentialPermit[residentialPermitTextFlag] ?? null;
        residentialPermitTextFlag++;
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
        extendedPassportSticker =
          data.extendedPassportSticker[extendedPassportStickerTextFlag] ?? null;
        extendedPassportStickerTextFlag++;
      }
      let person = {
        firstName: data.firstName[i],
        lastName: data.lastName[i],
        fatherName: data.fatherName[i],
        birthday: data.birthday[i],
        nationality: data.nationality[i],
        prevNationality: data.prevNationality[i],
        passportIssuer: data.passportIssuer[i],
        occupation:
          data.occupation[i] !== "undefined" && data.occupation[i] !== "null"
            ? data.occupation[i]
            : null,
        visaType: data.visaType[i],
        travelType:
          data.travelType[i] !== "undefined" && data.travelType[i] !== "null"
            ? data.travelType[i]
            : null,
        passportNumber: data.passportNumber[i],
        isVisited: data.isVisited[i],
        expireDate: data.expireDate[i],
        personalPhoto: personalPhoto,
        passportPhoto: passportPhoto,
        residentialPermit: residentialPermit,
        extendedPassportSticker: extendedPassportSticker,
      };
      persons.push(person);
    }
    // check the auto assignment
    let application;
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
    if (assignment) {
      application = await Application.create({
        mission: data.mission,
        email: data.email,
        phone: data.phone,
        amount: amount,
        currency: data.currency,
        persons: persons,
        isPaid: false,
        noteByUser: data.noteByUser,
      });
    } else {
      application = await Application.create({
        mission: data.mission,
        email: data.email,
        phone: data.phone,
        amount: amount,
        currency: data.currency,
        persons: persons,
        isPaid: false,
        noteByUser: data.noteByUser,
      });
    }

    return res.json({
      status: true,
      amount: amount,
      id: application._id,
      msg: "The application has been submitted successfully.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const setAssign = async (req, res) => {
  try {
    const { staff, applicationIds, note } = req.body;

    const applications = await Application.find({
      _id: { $in: applicationIds },
      status: { $ne: 3 },
    });

    for (let application of applications) {
      if (application.status == 3 || application.status == 4) {
        if (note == "") {
          await application.update({
            staff: staff,
            prevStaff: application.staff,
            assignedAt: Date.now(),
            status: 5,
          });
        } else {
          await application.update({
            staff: staff,
            prevStaff: application.staff,
            assignedAt: Date.now(),
            noteByAdminToStaff: note,
            status: 5,
          });
        }
      } else {
        if (note == "") {
          await application.update({
            staff: staff,
            prevStaff: application.staff,
          });
        } else {
          await application.update({
            staff: staff,
            prevStaff: application.staff,
          });
        }
      }
    }

    res.json({
      status: true,
      applications: applications,
      msg: "Successfully assigned.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const setArchive = async (req, res) => {
  try {
    const { ids, isArchived, userId } = req.body;
    const user = await User.findById(userId);
    const applications = await Application.find({
      _id: { $in: ids },
    });

    for (let application of applications) {
      if (user.role === "super_admin") {
        await application.update({
          archivedBySuperAdmin: isArchived ? userId : null,
        });
      } else if (user.role === "admin") {
        await application.update({
          archivedByAdmin: isArchived ? userId : null,
        });
      } else if (user.role === "staff") {
        await application.update({
          archivedByStaff: isArchived ? userId : null,
        });
      } else if (user.role === "treatment") {
        await application.update({
          archivedByTreatment: isArchived ? userId : null,
        });
      } else if (user.role === "agent") {
        await application.update({
          archivedByAgent: isArchived ? userId : null,
        });
      }
    }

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

const setRead = async (req, res) => {
  const { id, userId } = req.body;
  const application = await Application.findById(id).populate([
    "cancellingReadUser",
    "cancelledReadUser",
  ]);
  if (application.status == 7) {
    if (
      application.cancellingReadUser.findIndex(
        (user) => user._id.toString() === userId
      ) == -1
    ) {
      await application.cancellingReadUser.push(userId);
      await application.save();
      res.json({
        status: true,
      });
    } else {
      res.json({
        status: false,
        msg: "Already read.",
      });
    }
  } else {
    if (
      application.cancelledReadUser.findIndex(
        (user) => user._id.toString() === userId
      ) == -1
    ) {
      await application.cancelledReadUser.push(userId);
      await application.save();
      res.json({
        status: true,
      });
    } else {
      res.json({
        status: false,
        msg: "Already read.",
      });
    }
  }
};

const sendBack = async (req, res) => {
  try {
    const { ids, noteByStaff, isDirty } = req.body;
    const applications = await Application.find({
      _id: { $in: ids },
    });

    for (let application of applications) {
      await application.update({
        staff: application.prevStaff,
        prevStaff: application.staff,
        isDirty: isDirty ? isDirty : false,
        noteByStaff: noteByStaff,
      });
    }

    res.json({
      status: true,
      msg: "Successfully sent back.",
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
    const { id, userId, email, note } = req.body;
    const countries = await CountryModel.find({ status: true }).sort({
      name: 1,
    });
    const application = await Application.findById(id).populate("agent");
    const setting = await Setting.findOne();
    /*********************** START CREDIT DEDUCTION *********************/
    const user = await User.findById(userId);
    if (user.role == "agent") {
      if (checkUserBalance(user, Number(user.costPerEmail))) {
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
          application: id,
          cost: user.costPerEmail,
        });
      }
    }
    /************************ END CREDIT DEDCUTION *************************/
    const logo = await Logo.findOne({ type: "email" });
    let logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    if (application.by == "agent") {
      logoUrl = application.agent.avatar
        ? `${process.env.BASE_URL}/uploads/avatars/${application.agent.avatar}`
        : logoUrl;
    }

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );

    let attachments = [];

    if (application.attaches.length > 0) {
      for (let attach of application.attaches) {
        attachments.push({
          content: fs
            .readFileSync(`uploads/attachments/${attach.file}`)
            .toString("base64"),
          type:
            attach.file.split(".").pop() == "pdf"
              ? "application/pdf"
              : "image/" + attach.file.split(".").pop(),
          filename:
            application.persons[0].firstName +
            "_" +
            application.persons[0].lastName +
            "." +
            attach.file.split(".").pop(),
          disposition: "attachment",
        });
      }
    }

    if (application.status == 1) {
      const approvedEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../../templates/approvedEmail.ejs"),
        "utf-8"
      );
      let approvedParams = {};
      if (application.by == "agent") {
        approvedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: application.noteByStaff,
          isAdminOrAgent: true,
          note1: note,
          contactUsLink: `mailto:${application.agent.email}`,
          agentCorpName: application.agent.corpName,
          address: application.agent.address,
          city: application.agent.city,
          country: countries.find(
            (country) => country.abbreviation == application.agent.country
          ).name,
        };
      } else {
        approvedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: application.noteByStaff,
          isAdminOrAgent: true,
          note1: note,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
      }

      const compiledApprovedEmailTemplate = handlebars.compile(
        approvedEmailTemplate
      );
      const approvedEmailHtml = compiledApprovedEmailTemplate(approvedParams);
      await sgMail.send({
        to: email,
        from:
          setting !== null && setting.SENDGRID_USER !== ""
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Your application has been approved.",
        html: approvedEmailHtml,
        attachments: attachments,
      });
    } else if (application.status == 2) {
      const declinedEmailTemplate = fs.readFileSync(
        path.join(__dirname, "../../templates/declinedEmail.ejs"),
        "utf-8"
      );
      let declinedParams = {};
      if (application.by == "agent") {
        declinedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: application.noteByStaff,
          isAdminOrAgent: true,
          note1: note,
          contactUsLink: `mailto:${application.agent.email}`,
          agentCorpName: application.agent.corpName,
          address: application.agent.address,
          city: application.agent.city,
          country: countries.find(
            (country) => country.abbreviation == application.agent.country
          ).name,
        };
      } else {
        declinedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: application.noteByStaff,
          isAdminOrAgent: true,
          note1: note,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
      }

      const compiledDeclinedEmailTemplate = handlebars.compile(
        declinedEmailTemplate
      );
      const declinedEmailHtml = compiledDeclinedEmailTemplate(declinedParams);
      console.log(
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY,
        email
      );
      await sgMail.send({
        to: email,
        from:
          setting !== null && setting.SENDGRID_USER !== ""
            ? setting.SENDGRID_USER
            : process.env.SENDGRID_USER,
        subject: "Your application has been declined.",
        html: declinedEmailHtml,
        attachments: attachments,
      });
    }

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

const scheduleEmail = async (req, res) => {
  try {
    const schedule = req.body;
    await ScheduledEmail.create(schedule);
    res.json({
      status: true,
      msg: "Successfully scheduled.",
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
    const { id, userId, phone, note } = req.body;
    const countries = await CountryModel.find({ status: true }).sort({
      name: 1,
    });
    const application = await Application.findById(id).populate("agent");
    const setting = await Setting.findOne();
    /************************** START CREDIT DEDUCTION ************************/
    const user = await User.findById(userId);
    if (user.role == "agent") {
      if (checkUserBalance(user, Number(user.costPerSMS))) {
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
        // receipt history
        await SMSReceipt.create({
          agent: user._id,
          phone: phone,
          application: id,
          cost: user.costPerSMS,
        });
      }
    }
    /*************************** END CREDIT DEDUCTION **************************/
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
    let links = "";
    for (let attach of application.attaches) {
      links += `${process.env.BASE_URL}/uploads/attachments/${attach.file}\r\n`;
    }
    let content = "";
    if (application.status == 1) {
      content += `Your visa application has been approved.\r\n\r\n`;
      content += `We are pleased to inform you that your visa application has been approved.\r\n\r\n`;
      content += `Please find attached a copy of the approved application form.\r\n\r\n`;
    } else if (application.status == 2) {
      content += `Your visa application has been declined.\r\n\r\n`;
      content += `We are sorry to inform you that your visa application has been declined.\r\n\r\n`;
      content += `Please find attached a copy of the declined application form.\r\n\r\n`;
    }
    if (application.by == "agent") {
      content += `*** ${application.noteByStaff} ***\r\n`;
      content += `*** ${note} ***\r\n\r\n`;
      content += `Thanks for your choosing our services.\r\n\r\n`;
      content += `Link of attachments\r\n`;
      content += `${links}\r\n\r\n`;
      content += `${application.agent.corpName}\r\n`;
      content += `${application.agent.address}\r\n`;
      content += `${application.agent.city}\r\n`;
      content += `${
        countries.find(
          (country) => country.abbreviation == application.agent.country
        ).name
      }`;
    } else {
      content += `*** ${application.noteByStaff} ***\r\n`;
      content += `*** ${note} ***\r\n\r\n`;
      content += `Thanks for your choosing our services.\r\n\r\n`;
      content += `Link of attachments\r\n`;
      content += `${links}\r\n\r\n`;
      content += `iranvisa.online`;
    }

    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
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

const scheduleSMS = async (req, res) => {
  try {
    const schedule = req.body;
    await ScheduledSMS.create(schedule);
    res.json({
      status: true,
      msg: "Successfully scheduled.",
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
    let data = req.body;

    let application = await Application.findById(id);

    if (req.files) {
      if (req.files["attaches[]"] && req.files["attaches[]"].length) {
        data["attaches"] = [];
        for (let file of req.files["attaches[]"]) {
          if (file.mimetype.includes("image")) {
            let filename =
              path.parse(file.filename).name +
              "_1" +
              path.parse(file.filename).ext;
            await sharp(file.path)
              .jpeg({ quality: 90 })
              .toFile(
                path.resolve(
                  file.destination,
                  "../../uploads/attachments",
                  filename
                )
              );
            if (fs.existsSync(file.path)) {
              fs.unlinkSync(file.path);
            }
            data["attaches"].push({
              file: filename,
              createdAt: Date.now(),
            });
          } else {
            data["attaches"].push({
              file: file.filename,
              createdAt: Date.now(),
            });
          }
        }

        for (let attach of application.attaches) {
          if (fs.existsSync(`uploads/attachments/${attach.file}`)) {
            fs.unlinkSync(`uploads/attachments/${attach.file}`);
          }
        }
      } else if (req.files["documents[]"] && req.files["documents[]"].length) {
        data["additionalDocuments"] = [];
        for (let file of req.files["documents[]"]) {
          if (file.mimetype.includes("image")) {
            let filename =
              path.parse(file.filename).name +
              "_1" +
              path.parse(file.filename).ext;
            await sharp(file.path)
              .jpeg({ quality: 90 })
              .toFile(
                path.resolve(
                  file.destination,
                  "../../uploads/documents",
                  filename
                )
              );
            fs.unlinkSync(file.path);
            data["additionalDocuments"].push({
              file: filename,
              createdAt: Date.now(),
            });
          } else {
            data["additionalDocument"].push({
              file: file.filename,
              createdAt: Date.now(),
            });
          }
        }

        for (let document of application.additionalDocuments) {
          if (fs.existsSync(`uploads/documents/${document.file}`)) {
            fs.unlinkSync(`uploads/documents/${document.file}`);
          }
        }
      }
    }

    if (data.status && application.by === "agent") {
      data["isReadByAgent"] = false;
    }

    await application.update(data);
    let attachments = [];
    if (data.status && application.by == "global") {
      const setting = await Setting.findOne();
      const logo = await Logo.findOne({ type: "email" });
      const logoUrl = logo
        ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
        : `${process.env.BASE_URL}/images/logo.png`;
      if (req.files && req.files["attaches[]"]) {
        for (let attach of req.files["attaches[]"]) {
          let filename = "";
          let ext = "";
          if (path.parse(attach.filename).ext !== ".pdf") {
            filename =
              path.parse(attach.filename).name +
              "_1" +
              path.parse(attach.filename).ext;
            ext = "jpg";
          } else {
            filename = attach.filename;
            ext = "pdf";
          }
          attachments.push({
            content: fs
              .readFileSync(
                path.join(__dirname, `../../../uploads/attachments/${filename}`)
              )
              .toString("base64"),
            type: attach.mimetype,
            filename:
              application.persons[0].firstName +
              "_" +
              application.persons[0].lastName +
              "." +
              ext,
            disposition: "attachment",
          });
        }
      }
      sgMail.setApiKey(
        setting !== null && setting.SENDGRID_API_KEY !== ""
          ? setting.SENDGRID_API_KEY
          : process.env.SENDGRID_API_KEY
      );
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
      if (data.status == 1) {
        const approvedEmailTemplate = fs.readFileSync(
          path.join(__dirname, "../../templates/approvedEmail.ejs"),
          "utf-8"
        );
        const approvedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: data.noteByStaff,
          isAdminOrAgent: false,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
        const compiledApprovedEmailTemplate = handlebars.compile(
          approvedEmailTemplate
        );
        const approvedEmailHtml = compiledApprovedEmailTemplate(approvedParams);
        await sgMail.send({
          to: application.email,
          from:
            setting !== null && setting.SENDGRID_USER !== ""
              ? setting.SENDGRID_USER
              : process.env.SENDGRID_USER,
          subject: "Your application has been approved.",
          html: approvedEmailHtml,
          attachments: attachments,
        });
      } else if (data.status == 2) {
        const declinedEmailTemplate = fs.readFileSync(
          path.join(__dirname, "../../templates/declinedEmail.ejs"),
          "utf-8"
        );
        const declinedParams = {
          logoUrl: logoUrl,
          applicationId: application._id,
          note: data.noteByStaff,
          isAdminOrAgent: false,
          contactUsLink: `${process.env.BASE_URL}/contact-us`,
        };
        const compiledDeclinedEmailTemplate = handlebars.compile(
          declinedEmailTemplate
        );
        const declinedEmailHtml = compiledDeclinedEmailTemplate(declinedParams);
        await sgMail.send({
          to: application.email,
          from:
            setting !== null && setting.SENDGRID_USER !== ""
              ? setting.SENDGRID_USER
              : process.env.SENDGRID_USER,
          subject: "Your application has been declined.",
          html: declinedEmailHtml,
          attachments: attachments,
        });
      } else if (data.status == 4) {
        const setting = await Setting.findOne();
        if (application.by == "global" && !application.orderNumber) {
          let orderNumber = uniqid();
          await application.update({
            orderNumber: orderNumber,
            isPaid: true,
          });

          await Transaction.create({
            orderId: orderNumber,
            firstName: application.persons[0].firstName,
            lastName: application.persons[0].lastName,
            email: application.email,
            application: application._id,
            amount: application.amount,
          });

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
          fs.writeFileSync(
            `uploads/barcodes/${barcodeFileName}`,
            barcodeBuffer
          );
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
          const logo = await Logo.findOne({ type: "email" });
          const logoUrl = logo
            ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
            : `${process.env.BASE_URL}/images/logo.png`;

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
                            * {font-family: 'Rubik', sans-serif;font-family: 'Saira Extra Condensed', sans-serif;}
                            body {margin: 0px;}
                            .pdf-container {height: 100vh; max-width: calc(100vh * 0.70744);}
                            .header {display: flex;justify-content: space-between;align-items: center;border-bottom: 2px solid #879196;position: relative;padding: 8px;}
                            .header .corp-map {position: absolute;left: calc(50% - 80px);width: 160px;height: 150px;z-index: 1;}
                            .header .left-header, .header .right-header {z-index: 2;}
                            .header .left-header .left-top-header {display: flex;justify-content: center;align-items: center;margin-bottom: 20px;}
                            .header .left-header .corp-logo {height: 62px; margin-top: 2px;margin-right: 20px;}
                            .header .left-header h3.corp-brand {font-size: 18px;line-height: 1;color: #62686c;font-weight: 700;margin-top: 5px;margin-bottom: 5px;}
                            .header .left-header p {margin-top: 0;margin-bottom: 0;line-height: 1.2;font-weight: bold;color: #62686c;font-size: 16px;}
                            .header .left-header .left-bottom-header p {font-size: 16px;color: #000000;}
                            .header .right-header .qrcode {width: 140;height: 140px;border-radius: 14px;}
                            .content {padding: 15px 15px;}
                            .photo-section {display: flex;justify-content: space-between;align-items: center;}
                            .photo-section .photo-wrapper {display: inline-block;}
                            .photo-section .photo-wrapper > .photo-wrap {display: inline-block;padding: 2px;border: 1px solid #000000;font-size: 0;}
                            .photo-section .photo-wrapper .passport-photo {width: 140px;height: 170px;}
                            .photo-section .photo-wrapper > .applicant-name {width: 140px;text-align: center;font-weight: bold;font-size: 16px;line-height: 20px;margin-bottom: 10px;}
                            .photo-section .notification {font-size: 22px;padding: 20px;color: #F44336;flex-basis: 327px;margin-top: -35px;}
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
                        </style>
                    </head>
                    <body>`;
          for (let person of application.persons) {
            html += `
                    <div class="pdf-container">
                        <div class="header">
                                <img src="${req.protocol}://${
              req.headers.host
            }/uploads/map.png" class="corp-map"/>
                                <div class="left-header">
                                    <div class="left-top-header">
                                        <img class="corp-logo" src="${logoUrl}" style="max-width: 120px; height: auto; max-height: 100px; margin-top: 25px;"/>
                                        <div><h3 class="corp-brand">Submitted Visa Application Form</h3></div>
                                    </div>
                                    <div class="left-bottom-header"><p>Date: ${moment().format(
                                      "MM/DD/YYYY"
                                    )}</p><p>Application ID: ${
              application._id
            }</p></div>
                                </div>
                                <div class="right-header"><img class="qrcode" src="${
                                  req.protocol
                                }://${
              req.headers.host
            }/uploads/qrcodes/${qrcodeFileName}"/></div>
                            </div>
                            <div class="content">
                                <div class="photo-section">
                                    <div class="photo-wrapper">
                                        <div class="photo-wrap"><img src="${
                                          req.protocol
                                        }://${
              req.headers.host
            }/uploads/personal_photos/${
              person.personalPhoto
            }" class="passport-photo"/></div>
                                        <div class="applicant-name">${
                                          person.firstName ?? ""
                                        } ${person.lastName ?? ""}</div>
                                    </div>
                                    <div class="notification">
                                        Please note that this is not a Visa or permission to enter Iran, this is just a recepit for the application you made.
                                    </div>
                                </div>
                                <div class="detail-section">
                                    <h4 class="detail-title">Application Details</h4>
                                    <table>
                                        <tr><td>Place of issue</td><td>${
                                          application.mission?.name
                                        }</td></tr>
                                        <tr><td>Given Name</td><td>${
                                          person.firstName
                                        }</td></tr>
                                        <tr><td>Surname</td><td>${
                                          person.lastName
                                        }</td></tr>
                                        <tr><td>Father's Name</td><td>${
                                          person.fatherName
                                        }</td></tr>
                                        <tr><td>DOB</td><td>${moment(
                                          person.birthday
                                        ).format("DD/MM/YYYY")}</td></tr>
                                        <tr><td>Document Type</td><td>${
                                          person.travelType?.name
                                        }</td></tr>
                                        <tr><td>Passport No</td><td>${
                                          person.passportNumber
                                        }</td></tr>
                                        <tr><td>Expire Date</td><td>${moment(
                                          person.expireDate
                                        ).format("DD/MM/YYYY")}</td></tr>
                                        <tr><td>Type of Visa</td><td>${
                                          person.visaType?.name
                                        } - ${
              person.visaType?.stay_duration?.name
            }</td></tr>
                                    </table>
                                </div>
                                <div class="barcode-section">
                                    <img class="barcode" src="${
                                      req.protocol
                                    }://${
              req.headers.host
            }/uploads/barcodes/${barcodeFileName}"/>
                                    <div class="created-time">${moment(
                                      application.createdAt
                                    ).format("DD/MM/YYYY")}</div>
                                </div>
                            </div>
                            <div class="footer"><div class="application-id" style="font-size: 20px; color: #000000;">${
                              application._id
                            }</div></div>
                        </div>`;
          }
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
          const confirmEmailTemplate = fs.readFileSync(
            path.join(__dirname, "../../templates/confirmEmail.ejs"),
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
          });
        }
      }

      // SEND SMS
      try {
        let links = "";
        if (data.status == 1 || data.status == 2) {
          if (req.files && req.files["attaches[]"]) {
            for (let attach of req.files["attaches[]"]) {
              links += `${process.env.BASE_URL}/uploads/attachments/${attach.filename}\r\n`;
            }
          }
          await twilio.messages.create({
            body: `Your Visa Application with No. ${application._id} has been ${
              data.status == 1 ? "Approved" : "Declined"
            } on ${moment().format("DD/MM/YYYY")}\r\n\r\n${
              data.noteByStaff
            }\r\n\r\nPlease check following link:\r\n\r\n${links}\r\niranvisa.online
                      `,
            from: `+${TWILIO_PHONE}`,
            to: `+${application.phone}`,
          });
        } else if (data.status == 4 && application.by == "global") {
          let content = `Your Visa Application ${application._id} has been submitted successfully, You will receive an email shortly with details of your application, please allow 10 days before tracking your application.\r\n\r\n`;
          await twilio.messages.create({
            body: content,
            from: `+${
              setting !== null && setting.TWILIO_PHONE
                ? setting.TWILIO_PHONE
                : process.env.TWILIO_PHONE
            }`,
            to: `+${application.phone}`,
          });
        }
      } catch (err) {
        console.log(err.message);
      }
      // SEND WHATSAPP
      // result = await twilio.messages.create({
      //     body: ``,
      //     from: `whatsapp:${setting.TWILIO_WHATSAPP_PHONE}`,
      //     to: `whatsapp:+447470174216`
      // });
    }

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
      status: true,
      admins: admins,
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

const confirm = async (req, res) => {
  try {
    const { id, date } = req.body;
    const application = await Application.findById(id);
    await application.update({
      confirmDate: date,
    });
    res.json({
      status: true,
      msg: "Successfully confirmed",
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
    const { id, note } = req.body;
    const application = await Application.findById(id).populate("agent");
    if (application.by == "agent") {
      const amount = application.amount;
      await application.agent.update({
        credit: Number(application.agent.credit) + Number(amount),
      });
      await ActionLog.create({
        agent: application.agent._id,
        type: "DELETE_VISA",
        price: Number(amount),
        previousCredit: Number(application.agent.credit),
        availableCredit: Number(application.agent.credit) + Number(amount),
      });
    }

    await application.update({
      isDeleted: true,
      deletedNote: note,
    });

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

const unremove = async (req, res) => {
  try {
    const { id } = req.body;
    const application = await Application.findById(id).populate("agent");
    const amount = application.amount;

    if (application.by == "agent") {
      if (checkUserBalance(application.agent, amount)) {
        await application.agent.update({
          credit: Number(application.agent.credit) - Number(amount),
        });
      } else {
        return res.json({
          status: false,
          msg: "The agent's credit is too unsufficient to undelete this visa.",
        });
      }
    }

    await application.update({
      isDeleted: false,
      deletedNote: "",
    });

    res.json({
      status: true,
      msg: "Successfully undeleted.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const downloadAttachments = async (req, res) => {
  let { id } = req.params;
  let application = await Application.findById(id);
  let filename = `attach_${Date.now()}.zip`;
  const output = fs.createWriteStream(`uploads/zips/${filename}`);
  const archive = archiver("zip", {
    zlib: { level: 9 },
  });

  archive.pipe(output);
  for (let attach of application.attaches) {
    archive.append(fs.createReadStream(`uploads/attachments/${attach.file}`), {
      name: attach.file,
    });
  }
  for (let document of application.additionalDocuments) {
    archive.append(fs.createReadStream(`uploads/documents/${document.file}`), {
      name: document.file,
    });
  }
  archive.finalize();

  output.on("close", () => {
    res.download(`uploads/zips/${filename}`, async (err) => {
      if (err) throw err;
      fs.unlinkSync(`uploads/zips/${filename}`);
    });
  });
};

const checkAdditionalDocuments = async (req, res) => {
  const { ids } = req.params;
  const applications = await Application.find({
    _id: { $in: ids },
  });
  let status = true;

  for (let application of applications) {
    if (application.additionalDocuments.length == 0) {
      status = false;
      break;
    }
  }

  res.json({
    status,
  });
};

const getCancellingCount = async (req, res) => {
  const { id } = req.query;
  const user = await User.findById(id);
  let count = 0;
  if (user.role == "super_admin" || user.role == "admin") {
    count = await Application.find({
      status: 7,
    }).count();
  } else if (user.role == "staff") {
    count = await Application.find({
      staff: id,
      status: 7,
    }).count();
  } else if (user.role == "agent") {
    count = await Application.find({
      agent: id,
      status: 7,
    }).count();
  }
  res.json(count);
};

const checkAvailableCancel = async (req, res) => {
  const { ids } = req.body;
  const applications = await Application.find({
    _id: { $in: ids },
  });
  let status = true;

  for (let application of applications) {
    const hours = moment
      .duration(moment(application.createdAt).diff(moment()))
      .asHours();
    if (Math.abs(hours) > 12) {
      status = false;
      break;
    }
  }
  res.json({
    status,
  });
};

const cancelling = async (req, res) => {
  try {
    const { ids, userId, role, noteByAdmin, deductAmount } = req.body;

    const applications = await Application.find({
      _id: { $in: ids },
    });

    let amount = 0;
    for (let application of applications) {
      const user = await User.findById(application.agent);
      if (application.status == 4) {
        if (role == "admin" || role == "super_admin") {
          await application.update({
            staff: userId,
            status: 8,
            noteByAdmin: noteByAdmin,
          });
          amount += Number(application.amount);
        } else {
          await application.update({
            status: 8,
          });
          amount += Number(application.amount);
        }
        await user.update({
          credit: Number(user.credit) + Number(application.amount),
        });
        await ActionLog.create({
          agent: user._id,
          type: "CANCEL_VISA",
          price: Number(application.amount),
          previousCredit: Number(user.credit),
          availableCredit: Number(user.credit) + Number(application.amount),
        });
      } else if (application.status == 5 || application.status == 6) {
        if (role == "admin" || role == "super_admin") {
          await application.update({
            staff: userId,
            status: 8,
            noteByAdmin: noteByAdmin,
          });
          amount += Number(application.amount) - Number(deductAmount);
          await user.update({
            credit: Number(user.credit) + Number(amount),
          });
          await ActionLog.create({
            agent: user._id,
            type: "CANCEL_VISA",
            price: Number(amount),
            previousCredit: Number(user.credit),
            availableCredit: Number(user.credit) + Number(amount),
          });
        } else {
          await application.update({
            status: 7,
          });
        }
      } else {
        await application.update({
          status: 7,
        });
      }
    }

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
      status: true,
      admins: admins,
      amount: amount,
      msg:
        role == "agent"
          ? "Your request for cancellation has been sent."
          : "Successfully cancelled.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const cancel = async (req, res) => {
  try {
    const { id } = req.params;
    const application = await Application.findById(id);
    await application.update({
      status: 8,
    });

    const user = await User.findById(application.agent);
    await user.update({
      credit: Number(user.credit) + Number(application.amount) * 0.7,
    });
    await ActionLog.create({
      agent: user._id,
      type: "CANCEL_VISA",
      price: Number(application.amount) * 0.7,
      previousCredit: Number(user.credit),
      availableCredit: Number(user.credit) + Number(application.amount) * 0.7,
    });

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
      status: true,
      admins: admins,
      application: application,
      msg: "Successfully updated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const cancelGlobalApplication = async (req, res) => {
  try {
    const { id, amount, note } = req.body;
    const application = await Application.findById(id);
    const transaction = await Transaction.findOne({ application: id });

    const setting = await Setting.findOne();
    const stripe = require("stripe")(
      setting !== null && setting.STRIPE_SECRET_KEY
        ? setting.STRIPE_SECRET_KEY
        : process.env.STRIPE_SECRET_KEY
    );
    if (transaction && transaction.orderId.substring(0, 3) == "pi_") {
      const paymentIntent = await stripe.refunds.create({
        payment_intent: transaction.orderId,
        amount: amount,
      });
    }
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    const cancelEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/cancelEmail.ejs"),
      "utf-8"
    );
    let cancelParams = {
      logoUrl: logoUrl,
      firstName: application.persons[0].firstName,
      lastName: application.persons[0].lastName,
      applicationId: id,
      note: note,
      amount: amount,
    };
    const compiledCancelEmailTemplate = handlebars.compile(cancelEmailTemplate);
    const cancelEmailHtml = compiledCancelEmailTemplate(cancelParams);
    await sgMail.send({
      to: application.email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Notification of Application Cancellation",
      html: cancelEmailHtml,
    });
    if (transaction) {
      await transaction.update({
        amount: transaction.amount - Number(amount),
      });
    }
    await application.update({
      status: 8,
      noteByAdmin: note,
    });
    res.json({
      status: true,
      msg: "Successfully cancelled.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const search = async (req, res) => {
  const {
    userId,
    applicationNumber,
    passportNumber,
    firstName,
    lastName,
    birthday,
  } = req.body;
  let query = {
    status: { $in: [1, 2, 8] },
  };
  if (applicationNumber !== "") {
    query["_id"] = mongoose.Types.ObjectId(applicationNumber);
  }
  if (passportNumber !== "") {
    query["persons.passportNumber"] = new RegExp(passportNumber, "i");
  }
  if (firstName !== "") {
    query["persons.firstName"] = new RegExp(firstName, "i");
  }
  if (lastName !== "") {
    query["persons.lastName"] = new RegExp(lastName, "i");
  }
  if (birthday !== "") {
    query["persons.birthday"] = moment(birthday).format("YYYY-MM-DD");
  }

  query["by"] = "agent";
  query["agent"] = userId;

  const applications = await Application.find(query).sort({ status: 1 });

  res.json(applications);
};

const checkResolve = async (req, res) => {
  const { id } = req.params;
  const application = await Application.findById(id);

  if (
    application.status == 8 ||
    application.status == 1 ||
    application.status == 2
  ) {
    res.json(true);
  } else {
    res.json(false);
  }
};

const _process = async (req, res) => {
  try {
    const { ids } = req.body;

    for (let id of ids) {
      let application = await Application.findById(id);
      let persons = application.persons.map((person) => {
        person.isProcessed = true;
        return person;
      });
      await application.update({
        persons: persons,
        processedAt: Date.now(),
        status: 6,
      });
    }

    const applications = await Application.find({
      _id: { $in: ids },
    }).populate("agent");

    res.json({
      status: true,
      applications: applications,
      msg: "Successfully processed.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const contact = async (req, res) => {
  try {
    const { role } = req.body;
    if (role === "agent") {
      const { id, isApproval, isOther, message } = req.body;
      const application = await Application.findById(id).populate([
        "staff",
        "agent",
      ]);
      let _message = "";
      let attachments = [];
      if (isApproval) {
        if (
          fs.existsSync(
            `uploads/passport_photos/${application.persons[0].passportPhoto}`
          )
        ) {
          fs.copyFileSync(
            `uploads/passport_photos/${application.persons[0].passportPhoto}`,
            `uploads/message_file/${application.persons[0].passportPhoto}`
          );
          attachments.push(application.persons[0].passportPhoto);
        }
        if (
          fs.existsSync(
            `uploads/personal_photos/${application.persons[0].personalPhoto}`
          )
        ) {
          fs.copyFileSync(
            `uploads/personal_photos/${application.persons[0].personalPhoto}`,
            `uploads/message_file/${application.persons[0].personalPhoto}`
          );
          attachments.push(application.persons[0].personalPhoto);
        }
        if (application.attaches.length > 0) {
          for (let attach of application.attaches) {
            if (fs.existsSync(`uploads/attachments/${attach}`)) {
              fs.copyFileSync(
                `uploads/attachments/${attach}`,
                `uploads/message_file/${attach}`
              );
              attachments.push(attach);
            }
          }
        }
        _message += `** Approval **\r\n`;
      } else {
        if (
          fs.existsSync(
            `uploads/passport_photos/${application.persons[0].passportPhoto}`
          )
        ) {
          fs.copyFileSync(
            `uploads/passport_photos/${application.persons[0].passportPhoto}`,
            `uploads/message_file/${application.persons[0].passportPhoto}`
          );
          attachments.push(application.persons[0].passportPhoto);
        }
        if (
          fs.existsSync(
            `uploads/personal_photos/${application.persons[0].personalPhoto}`
          )
        ) {
          fs.copyFileSync(
            `uploads/personal_photos/${application.persons[0].personalPhoto}`,
            `uploads/message_file/${application.persons[0].personalPhoto}`
          );
          attachments.push(application.persons[0].personalPhoto);
        }
      }
      if (isOther) {
        _message += `** ${message} **\r\n`;
      }
      _message += `Application number: ${application._id}\r\n`;
      _message += `Given name: ${application.persons[0].firstName}\r\n`;
      _message += `Surname: ${application.persons[0].lastName}\r\n`;
      _message += `DOB: ${moment(application.persons[0].birthday).format(
        "DD/MM/YYYY"
      )}\r\n`;
      _message += `Passport number: ${application.persons[0].passportNumber}\r\n`;

      await Communication.create({
        sender: application.agent._id,
        receiver: application.staff._id,
        text: _message,
        attachments: attachments,
      });
    } else {
      const {
        id,
        isPassportPhoto,
        isPersonalPhoto,
        isBrpCard,
        isExtendedPassportSticker,
        isOther,
        message,
      } = req.body;
      const application = await Application.findById(id).populate([
        "staff",
        "agent",
      ]);
      let _message = "";
      let attachments = [];
      if (
        isPassportPhoto &&
        fs.existsSync(
          `uploads/passport_photos/${application.persons[0].passportPhoto}`
        )
      ) {
        fs.copyFileSync(
          `uploads/passport_photos/${application.persons[0].passportPhoto}`,
          `uploads/message_file/${application.persons[0].passportPhoto}`
        );
        attachments.push(application.persons[0].passportPhoto);
      }
      if (
        isPersonalPhoto &&
        fs.existsSync(
          `uploads/personal_photos/${application.persons[0].personalPhoto}`
        )
      ) {
        fs.copyFileSync(
          `uploads/personal_photos/${application.persons[0].personalPhoto}`,
          `uploads/message_file/${application.persons[0].personalPhoto}`
        );
        attachments.push(application.persons[0].personalPhoto);
      }
      if (
        isBrpCard &&
        fs.existsSync(
          `uploads/residential_permits/${application.persons[0].residentialPermit}`
        )
      ) {
        fs.copyFileSync(
          `uploads/residential_permits/${application.persons[0].residentialPermit}`,
          `uploads/message_file/${application.persons[0].residentialPermit}`
        );
        attachments.push(application.persons[0].residentialPermit);
      }
      if (
        isExtendedPassportSticker &&
        fs.existsSync(
          `uploads/extended_passport_stickers/${application.persons[0].extendedPassportSticker}`
        )
      ) {
        fs.copyFileSync(
          `uploads/extended_passport_stickers/${application.persons[0].extendedPassportSticker}`,
          `uploads/message_file/${application.persons[0].extendedPassportSticker}`
        );
        attachments.push(application.persons[0].extendedPassportSticker);
      }
      if (isOther && message !== "") {
        _message += `** ${message} **\r\n`;
      }
      _message += `Application number: ${application._id}\r\n`;
      _message += `Given name: ${application.persons[0].firstName.toUpperCase()}\r\n`;
      _message += `Surname: ${application.persons[0].lastName.toUpperCase()}\r\n`;
      _message += `DOB: ${moment(application.persons[0].birthday).format(
        "DD/MM/YYYY"
      )}\r\n`;
      _message += `Passport number: ${application.persons[0].passportNumber}\r\n`;

      await Communication.create({
        sender: application.staff._id,
        receiver: application.agent._id,
        text: _message,
        attachments: attachments,
      });
    }
    res.json({
      status: true,
      msg: "Successfully contacted.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const getDeletedApplications = async (req, res) => {
  const { type, page, pageSize } = req.query;
  const skip = (page - 1) * pageSize;
  let applications = [];
  applications = await Application.find({
    isDeleted: true,
    by: type,
  })
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(Number(pageSize))
    .populate([
      {
        path: "agent",
        populate: {
          path: "currency",
        },
      },
      {
        path: "staff",
      },
      {
        path: "prevStaff",
      },
      {
        path: "persons.travelType",
      },
      {
        path: "persons.visaType",
        populate: {
          path: "stay_duration",
        },
      },
      {
        path: "persons.occupation",
      },
      {
        path: "mission",
      },
      {
        path: "cancellingReadUser",
      },
      {
        path: "cancelledReadUser",
      },
    ])
    .lean();

  for (let i = 0; i < applications.length; i++) {
    let dependOnNationality = true;
    if (moment(applications[i].createdAt).isAfter(moment("2024-01-28 09:50"))) {
      dependOnNationality = true;
    } else {
      dependOnNationality = false;
    }
    applications[i] = {
      ...applications[i],
      dependOnNationality: dependOnNationality,
    };
  }

  const total = await Application.find({
    isDeleted: true,
    by: type,
  }).count();

  res.json({
    applications: applications,
    total: total,
  });
};

const globalSearch = async (req, res) => {
  const { search, status, agent, userId } = req.query;
  const user = await User.findById(userId);
  let query = {
    $and: [],
  };
  if (status != "all") {
    query["$and"].push({
      status: status,
    });
  }

  if (agent != "all") {
    query["$and"].push({
      agent: agent,
    });
  }

  if (user.role == "staff" || user.role == "treatment") {
    query["$and"].push({
      staff: userId,
    });
  } else if (user.role == "agent") {
    query["$and"].push({
      agent: userId,
    });
  }

  query["$and"].push({
    $or: [
      {
        _id: mongoose.Types.ObjectId.isValid(search)
          ? mongoose.Types.ObjectId(search)
          : null,
      },
      {
        "persons.passportNumber": new RegExp(search, "i"),
      },
      {
        "persons.firstName": new RegExp(search, "i"),
      },
      {
        "persons.lastName": new RegExp(search, "i"),
      },
    ],
  });

  const populate = [
    {
      path: "agent",
      populate: {
        path: "currency",
      },
    },
    {
      path: "prevStaff",
    },
    {
      path: "persons.visaType",
      populate: {
        path: "stay_duration",
      },
    },
    {
      path: "persons.occupation",
    },
    {
      path: "mission",
    },
    {
      path: "staff",
    },
  ];

  const applications = await Application.find(query)
    .sort({ createdAt: -1 })
    .populate(populate);

  res.json({
    applications,
  });
};

const globalContact = async (req, res) => {
  try {
    const {
      userId,
      firstName,
      lastName,
      applicationId,
      passportPhoto,
      personalPhoto,
      other,
      note,
    } = req.body;
    const ref = uniqid();
    const password = generatePassword(8);

    const contact = await GlobalContact.create({
      firstName,
      lastName,
      user: userId,
      application: applicationId,
      passportPhoto,
      personalPhoto,
      other,
      note,
      ref,
      password,
    });

    const setting = await Setting.findOne();
    const logo = await Logo.findOne({ type: "email" });
    const logoUrl = logo
      ? `${process.env.BASE_URL}/uploads/logos/${logo.image}`
      : `${process.env.BASE_URL}/images/logo.png`;
    const application = await Application.findById(applicationId);

    let message = "";
    let attachments = [];
    if (passportPhoto) {
      message += "** Passport photo **\r\n";
      if (
        fs.existsSync(
          `uploads/passport_photos/${application.persons[0].passportPhoto}`
        )
      ) {
        fs.copyFileSync(
          `uploads/passport_photos/${application.persons[0].passportPhoto}`,
          `uploads/message_file/${application.persons[0].passportPhoto}`
        );
        attachments.push(application.persons[0].passportPhoto);
      }
    }
    if (personalPhoto) {
      message += "** Personal photo **\r\n";
      if (
        fs.existsSync(
          `uploads/personal_photos/${application.persons[0].personalPhoto}`
        )
      ) {
        fs.copyFileSync(
          `uploads/personal_photos/${application.persons[0].personalPhoto}`,
          `uploads/message_file/${application.persons[0].personalPhoto}`
        );
        attachments.push(application.persons[0].personalPhoto);
      }
    }
    if (other) {
      message += `** ${note} **\r\n`;
    }
    message += `Application number: ${applicationId}\r\n`;
    message += `Give name: ${firstName}\r\n`;
    message += `Surname: ${lastName}\r\n`;
    message += `DOB: ${moment(application.persons[0].birthday).format(
      "DD/MM/YYYY"
    )}\r\n`;
    message += `Passport number: ${application.persons[0].passportNumber}\r\n`;

    await GlobalCommunication.create({
      global: contact._id,
      user: userId,
      sender: "user",
      receiver: "global",
      text: message,
      attachments: attachments,
    });

    sgMail.setApiKey(
      setting !== null && setting.SENDGRID_API_KEY !== ""
        ? setting.SENDGRID_API_KEY
        : process.env.SENDGRID_API_KEY
    );
    const globalContactEmailTemplate = fs.readFileSync(
      path.join(__dirname, "../../templates/globalContactEmail.ejs"),
      "utf-8"
    );
    const globalContactParams = {
      logoUrl: logoUrl,
      firstName: firstName,
      lastName: lastName,
      applicants: application.persons.length,
      submittedDate: moment(application.createdAt).format("DD/MM/YYYY"),
      passportPhoto: passportPhoto,
      personalPhoto: personalPhoto,
      other: other,
      note: note,
      password: password,
      link: `${process.env.BASE_URL}/private-chat/?ref=${ref}`,
    };
    const compiledGlobalContactEmailTemplate = handlebars.compile(
      globalContactEmailTemplate
    );
    const globalContactEmailHtml =
      compiledGlobalContactEmailTemplate(globalContactParams);
    await sgMail.send({
      to: application.email,
      from:
        setting !== null && setting.SENDGRID_USER !== ""
          ? setting.SENDGRID_USER
          : process.env.SENDGRID_USER,
      subject: "Request for Additional Details for Your Visa Application.",
      html: globalContactEmailHtml,
    });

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

    let content = "";
    content += `Request for Additional Details for Your Visa Application.\r\n\r\n`;
    content += `Dear applicant ${firstName} ${lastName}\r\n\r\n`;
    content += `Number of Applicants: ${application.persons.length}\r\n`;
    content += `Submitted Date: ${moment(application.createdAt).format(
      "DD/MM/YYYY"
    )}\r\n\r\n`;
    content += `We are reaching out to you to request additional details for your visa application. To provide the neccessary information, please utilize the secure link below. By clicking on the link, you will be able to communicate with one of our staff members.\r\n\r\n`;
    content += `Reason:\r\n`;
    if (passportPhoto) content += ` Passport photo\r\n`;
    if (personalPhoto) content += ` Personal photo\r\n`;
    if (other) content += ` Other\r\n`;
    content += `\r\n`;
    content += `Password: ${password}\r\n\r\n`;
    content += `Communication link: ${process.env.BASE_URL}/private-chat/?ref=${ref}\r\n\r\n`;
    content += `Kind regards\r\niranvisa.online`;

    await twilio.messages.create({
      body: content,
      from: `+${TWILIO_PHONE}`,
      to: `+${application.phone}`,
    });

    return res.json({
      status: true,
      contact: contact,
      msg: "Successfully sent. you will receive a message soon.",
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const generatePassword = (length) => {
  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let password = "";
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    password += chars[randomIndex];
  }

  return password;
};

const updateContactInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, phone } = req.body;
    await Application.findByIdAndUpdate(id, { email, phone });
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

module.exports = {
  init,
  fetch,
  fetchByStatus,
  fetchById,
  create,
  globalCreate,
  setAssign,
  setArchive,
  setRead,
  sendBack,
  sendEmail,
  scheduleEmail,
  sendSMS,
  scheduleSMS,
  update,
  confirm,
  remove,
  unremove,
  downloadAttachments,
  getCancellingCount,
  checkAdditionalDocuments,
  checkAvailableCancel,
  cancelling,
  cancel,
  search,
  checkResolve,
  _process,
  contact,
  getDeletedApplications,
  globalSearch,
  globalContact,
  cancelGlobalApplication,
  updateContactInfo,
};
