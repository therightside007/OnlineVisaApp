const e = require("express");
const CountryModel = require("../../models/Country");

const fetch = async (req, res) => {
  const { search } = req.query;
  console.log(search);
  const countries = await CountryModel.find({
    name: new RegExp(search, "i"),
  }).sort({ name: 1 });
  return res.json(countries);
};

const fetchById = async (req, res) => {
  const { id } = req.params;
  const country = await CountryModel.findById(id);
  return res.json(country);
};

const create = async (req, res) => {
  try {
    const data = req.body;
    const exist = await CountryModel.findOne({
      $or: [{ name: data.name }, { abbreviation: data.abbreviation }],
    });
    if (!exist) {
      await CountryModel.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The country already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const update = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const exist = await CountryModel.findOne({
      _id: {
        $ne: id,
      },
      $or: [
        {
          name: data.name,
        },
        {
          abbreviation: data.abbreviation,
        },
      ],
    });
    if (!exist) {
      await CountryModel.findByIdAndUpdate(id, data);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The country already exists.",
      });
    }
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    await CountryModel.findByIdAndUpdate(id, { status });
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

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    await CountryModel.findByIdAndDelete(id);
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

module.exports = {
  fetch,
  fetchById,
  create,
  update,
  updateStatus,
  remove,
};
