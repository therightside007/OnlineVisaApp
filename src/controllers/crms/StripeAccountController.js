const StripeAccount = require("../../models/StripeAccount");

const create = async (req, res) => {
  try {
    const data = req.body;
    await StripeAccount.create(data);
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

const fetch = async (req, res) => {
  try {
    const accounts = await StripeAccount.find();
    return res.json({
      status: true,
      result: accounts,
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
    const account = await StripeAccount.findById(id);
    return res.json({
      status: true,
      result: account,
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
    await StripeAccount.findByIdAndUpdate(id, data);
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
    await StripeAccount.findByIdAndDelete(id);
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
  create,
  fetch,
  fetchById,
  update,
  remove,
};
