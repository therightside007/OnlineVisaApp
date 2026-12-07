const GlobalMargin = require("../../models/GlobalFlightMargin");

const fetch = async (req, res) => {
  const data = await GlobalMargin.find().sort({
    searchType: 1,
    cabinClassCode: 1,
  });
  return res.json(data);
};

const fetchById = async (req, res) => {
  const { id } = req.params;
  const data = await GlobalMargin.findById(id);

  return res.json(data);
};

const create = async (req, res) => {
  try {
    const data = req.body;
    const isExist = await GlobalMargin.find({
      cabinClassCode: data.cabinClassCode,
      searchType: data.searchType,
      currency: data.currency,
      userType: data.userType,
    }).count();
    if (isExist) {
      res.json({
        status: false,
        msg: "The margin is already set.",
      });
    } else {
      await GlobalMargin.create(data);
      return res.json({
        status: true,
        msg: "Successfully created.",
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
    await GlobalMargin.findByIdAndUpdate(id, data);
    return res.json({
      status: true,
      msg: "Successfully updated",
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
    await GlobalMargin.findByIdAndDelete(id);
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
  fetch,
  fetchById,
  create,
  update,
  remove,
};
