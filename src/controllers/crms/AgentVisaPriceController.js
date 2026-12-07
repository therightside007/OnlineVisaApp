const mongoose = require("mongoose");
const AgentVisaPrice = require("../../models/AgentVisaPrice");
const contries = require("../../services/countries.json");

const fetch = async (req, res) => {
  let { search, categoryId } = req.query;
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
    .concat(contries)
    .filter((country) =>
      country.name.toLowerCase().includes(search.toLowerCase())
    );
  _countries = _countries.map((country) => country.abbreviation);
  let prices = await AgentVisaPrice.aggregate([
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
        $and: [
          {
            category: mongoose.Types.ObjectId(categoryId),
          },
          {
            "visa.status": true
          },
          {
            $or: [
              {
                price: { $gt: Number(search) - 1, $lt: Number(search) + 1 },
              },
              {
                "visa.name": new RegExp(search, "i"),
              },
              {
                country: { $in: _countries },
              },
            ],
          },
        ],
      },
    },
  ]);
  res.json(prices);
};

const fetchById = async (req, res) => {
  let { id } = req.params;
  let price = await AgentVisaPrice.findById(id);
  res.json(price);
};

const create = async (req, res) => {
  try {
    let { visaType, category, countries, price } = req.body;

    for (let country of countries) {
        const visaPrice = await AgentVisaPrice.findOne({ visaType, category, country: country.abbreviation })
        if (visaPrice) {
            await AgentVisaPrice.findByIdAndUpdate(visaPrice._id, {
                price
            })
        } else {
            await AgentVisaPrice.create({
              visaType,
              category,
              country: country.abbreviation,
              price,
            });
        }
    }
    res.json({
      status: true,
      msg: "The visa price is assiend successfully.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const duplicate = async (req, res) => {
  try {
    const { categoryId, targetCategoryId } = req.body;
    const prices = await AgentVisaPrice.find({
      category: targetCategoryId,
    });

    for (let price of prices) {
      await AgentVisaPrice.create({
        visaType: price.visaType,
        category: categoryId,
        country: price.country,
        price: price.price,
      });
    }

    res.json({
      status: true,
      msg: "Successfully duplicated.",
    });
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const addition = async (req, res) => {
  try {
    const { categoryId, country, price } = req.body;
    let prices = [];
    if (country === "all") {
      prices = await AgentVisaPrice.find({
        category: categoryId,
      });
    } else {
      prices = await AgentVisaPrice.find({
        category: categoryId,
        country: country,
      });
    }

    for (let _price of prices) {
      await _price.update({ price: Number(_price.price) + Number(price) });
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

const update = async (req, res) => {
  try {
    let { id } = req.params;
    let price = req.body;
    let result = await AgentVisaPrice.findByIdAndUpdate(id, price);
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
    const defaultPrice = await AgentVisaPrice.findById(id);
    const result = await AgentVisaPrice.updateMany(
      {
        visaType: defaultPrice.visaType,
        category: defaultPrice.category,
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
    await AgentVisaPrice.findByIdAndDelete(id);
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
  duplicate,
  addition,
  fetch,
  fetchById,
  update,
  updateStatus,
  remove,
};
