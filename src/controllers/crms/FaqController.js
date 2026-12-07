const Faq = require("../../models/Faq");

const fetch = async (req, res) => {
  const data = await Faq.find().sort({ name: 1 });
  return res.json(data);
};

const fetchById = async (req, res) => {
  const { id } = req.params;
  const data = await Faq.findById(id);
  return res.json(data);
};

const create = async (req, res) => {
  try {
    const data = req.body;
    await Faq.create(data);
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
    await Faq.findByIdAndUpdate(id, data);
    return res.json({
      status: true,
      msg: "Successfully updated.",
    });
  } catch {
    return res.json({
      status: false,
      msg: err.message,
    });
  }
};

const remove = async (req, res) => {
  try {
    const { id } = req.params;
    await Faq.findByIdAndDelete(id);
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
