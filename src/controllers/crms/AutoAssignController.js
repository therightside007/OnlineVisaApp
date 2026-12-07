const AutoAssignment = require("../../models/AutoAssignment");
const Setting = require('../../models/Setting')

const fetch = async (req, res) => {
  const assignments = await AutoAssignment.find().populate(['staff']);
  return res.json(assignments);
};

const fetchAutoAssignStatus = async (req, res) => {
    const setting = await Setting.findOne()
    return res.json(setting.IS_AUTO_ASSIGNMENT)
}

const create = async (req, res) => {
  try {
    const { staff, days, fromTime, toTime} = req.body;
    const isExist = await AutoAssignment.find({
        // staff: staff,
        days: {
            $in: days
        },
        fromTime: {
            $lte: fromTime
        },
        toTime: {
            $gte: fromTime
        }
    }).count();

    if (!isExist) {
        await AutoAssignment.create({
            staff,
            days,
            fromTime,
            toTime
        });
        return res.json({
          status: true,
          msg: "Successfully created.",
        });
    } else {
        return res.json({
            status: false,
            msg: "The period is already set, please try again."
        })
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
        const body = req.body;
        await AutoAssignment.findByIdAndUpdate(id, body);
        return res.json({
            status: true,
            msg: 'Successfully updated.'
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        })
    }
};

const updateAutoAssignStatus = async (req, res) => {
    try {
        const { status } = req.body;
        await Setting.findOneAndUpdate(null, {
            IS_AUTO_ASSIGNMENT: status
        }, {
            upsert: true
        });
        return res.json({
            status: true,
            msg: 'Successfully updated.'
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        })
    }
}

const remove = async (req, res) => {
    try {
        const { id } = req.params;
        await AutoAssignment.findByIdAndDelete(id)
        return res.json({
            status: true,
            msg: 'Successfully deleted.'
        })
    } catch (err) {
        return res.json({
            status: false,
            msg: err.message
        })
    }
};

module.exports = {
  fetch,
  fetchAutoAssignStatus,
  create,
  update,
  updateAutoAssignStatus,
  remove,
};
