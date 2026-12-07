const IranAirStaff = require("../../models/IranAirStaff");

const fetch = async (req, res) => {
  try {
    const staffs = await IranAirStaff.find().populate("user");
    return res.json({
      status: true,
      result: staffs,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const fetchById = async (req, res) => {
  try {
    const { id } = req.params;
    const staff = await IranAirStaff.findOne({ user: id }).populate("user");
    return res.json({
      status: true,
      result: staff,
    });
  } catch (err) {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const create = async (req, res) => {
  try {
    const data = req.body;
    await IranAirStaff.findOneAndUpdate({ type: data.type }, data, {
      upsert: true,
    });

    return res.json({
      status: true,
      msg: "Successfully created.",
    });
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
    await IranAirStaff.findByIdAndUpdate(id, data);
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
    await IranAirStaff.findByIdAndDelete(id);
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
  remove,
};
