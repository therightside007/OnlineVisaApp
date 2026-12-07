const BaggageWeight = require("../../models/BaggageWeight");

const fetch = async (req, res) => {
  const weights = await BaggageWeight.find().sort({ paxType: 1 });
  res.json(weights);
};

const fetchById = async (req, res) => {};

const create = async (req, res) => {
  try {
    const body = req.body;
    const exist = await BaggageWeight.find({
      paxType: body.paxType,
      cabinClassCode: body.cabinClassCode,
    }).count();
    if (!exist) {
      await BaggageWeight.create(body);
      res.json({
        status: true,
        msg: "Successfully created.",
      });
    } else {
      res.json({
        status: false,
        msg: "The weight already exists.",
      });
    }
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
    const body = req.body;
    const isExist = await BaggageWeight.find({
      _id: {
        $ne: id,
      },
      paxType: body.paxType,
      cabinClassCode: body.cabinClassCode,
    }).count();
    if (!isExist) {
      await BaggageWeight.findByIdAndUpdate(id, body);
      return res.json({
        status: true,
        msg: "Successfully updated.",
      });
    } else {
      return res.json({
        status: false,
        msg: "The weight already exists.",
      });
    }
  } catch (err) {
    res.json({
      status: false,
      msg: err.message,
    });
  }
};

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    await BaggageWeight.findByIdAndDelete(id);
    return res.json({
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
  fetch,
  fetchById,
  create,
  update,
  remove,
};
