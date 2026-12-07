const mongoose = require("mongoose");
const VisaPrice = require("../../models/VisaPrice");
const countries = require("../../services/countries.json");

const create = async (req, res) => {
  try {
    let { visaType, countries, usd_price, gbp_price, eur_price, cad_price } =
      req.body;
    for (let country of countries) {
      let price = await VisaPrice.findOne({
        visaType: visaType,
        country: country.abbreviation,
      });
      if (price) {
        await VisaPrice.findByIdAndUpdate(price._id, {
          usd_price,
          gbp_price,
          eur_price,
          cad_price,
        });
      } else {
        await VisaPrice.create({
          visaType,
          country: country.abbreviation,
          usd_price,
          gbp_price,
          eur_price,
          cad_price,
        });
      }
    }
    res.json({
      status: true,
      msg: "The visa price is assigned successully.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetch = async (req, res) => {
  let { search } = req.query;
  let _countries = [
    { name: "Default", abbreviation: "default" },
    { id: 1011, abbreviation: "xxa-uk", name: "XXA-UK" },
    { id: 1012, abbreviation: "xxa-ca", name: "XXA-CA" },
    { id: 1013, abbreviation: "xxa-eu", name: "XXA-EU" },
    { id: 1014, abbreviation: "xxb-uk", name: "XXB-UK" },
    { id: 1015, abbreviation: "xxb-ca", name: "XXB-CA" },
    { id: 1015, abbreviation: "xxb-eu", name: "XXB-EU" },
    { id: 1020, abbreviation: "x3b-uk", name: "XXXB-UK" },
    { id: 1020, abbreviation: "x3b-ca", name: "XXXB-CA" },
    { id: 1020, abbreviation: "x3b-eu", name: "XXXB-EU" },
  ]
    .concat(countries)
    .filter((country) =>
      country.name.toLowerCase().includes(search.toLowerCase())
    );
  _countries = _countries.map((country) => country.abbreviation);

  let prices = await VisaPrice.aggregate([
    {
      $lookup: {
        from: "visatypes",
        localField: "visaType",
        foreignField: "_id",
        as: "visa",
        pipeline: [
          {
            $lookup: {
              from: "visadurations",
              localField: "stay_duration",
              foreignField: "_id",
              as: "stay_duration",
            },
          },
        ],
      },
    },
    {
      $match: {
        "visa.status": true,
        $or: [
          {
            usd_price: { $gt: Number(search) - 1, $lt: Number(search) + 1 },
          },
          {
            gbp_price: { $gt: Number(search) - 1, $lt: Number(search) + 1 },
          },
          {
            eur_price: { $gt: Number(search) - 1, $lt: Number(search) + 1 },
          },
          {
            "visa.name": new RegExp(search, "i"),
          },
          {
            country: { $in: _countries },
          },
        ],
      },
    },
  ]);
  res.json(prices);
};

const fetchById = async (req, res) => {
  let { id } = req.params;
  let price = await VisaPrice.findById(id);
  res.json(price);
};

const fetchByDuration = async (req, res) => {
  let { id } = req.params;
  let prices = await VisaPrice.aggregate([
    {
      $lookup: {
        from: "visatypes",
        localField: "visaType",
        foreignField: "_id",
        as: "visa",
      },
    },
    {
      $match: {
        "visa.stay_duration": mongoose.Types.ObjectId(id),
        country: "default",
      },
    },
  ]);
  res.json(prices);
};

const update = async (req, res) => {
  try {
    let { id } = req.params;
    let price = req.body;
    let result = await VisaPrice.findByIdAndUpdate(id, price);
    res.json({
      status: true,
      msg: "Successfully updated.",
      data: result,
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const defaultPrice = await VisaPrice.findById(id);
    const result = await VisaPrice.updateMany(
      {
        visaType: defaultPrice.visaType,
      },
      {
        $set: {
          status: status,
        },
      }
    );
    res.json({
      status: true,
      msg: "Successfully updated.",
      data: result,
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
    let { id } = req.params;
    await VisaPrice.findByIdAndDelete(id);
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
  create,
  fetch,
  fetchById,
  fetchByDuration,
  update,
  updateStatus,
  remove,
};
