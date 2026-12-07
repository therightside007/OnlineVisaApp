const mongoose = require("mongoose");
const User = require("../../models/User");
const Announcement = require("../../models/Announcement");
const AnnounceHistory = require("../../models/AnnounceHistory");

const fetch = async (req, res) => {
  let { userId, search } = req.query;
  let user = await User.findById(userId);
  let announcements = [];
  if (user.role == "super_admin" || user.role == "admin") {
    announcements = await Announcement.find({
      $or: [
        {
          title: new RegExp(search, "i"),
        },
        {
          content: new RegExp(search, "i"),
        },
      ],
    })
      .populate("agents")
      .sort({ createdAt: -1 });
  } else if (user.role === "agent") {
    announcements = await Announcement.find({
      $and: [
        {
          $or: [
            {
              type: "agents",
            },
            {
              type: "agent",
              agents: {
                $in: [user._id],
              },
            },
            {
              type: "visa_group",
              visaGroups: {
                $in: ["all", user.category.toString()],
              },
            },
            {
              type: "irflight_group",
              irflightGroups: {
                $in: ["all", user.group.toString()],
              },
            },
          ],
        },
        {
          $or: [
            {
              title: new RegExp(search, "i"),
            },
            {
              content: new RegExp(search, "i"),
            },
          ],
        },
      ],
    })
      .populate("agents")
      .sort({ createdAt: -1 });
  } else if (user.role === "staff") {
    announcements = await Announcement.find({
      $and: [
        {
          type: "staffs",
        },
        {
          $or: [
            {
              title: new RegExp(search, "i"),
            },
            {
              content: new RegExp(search, "i"),
            },
          ],
        },
      ],
    })
      .populate("agents")
      .sort({ createdAt: -1 });
  }

  return res.json(announcements);
};

const fetchById = async (req, res) => {
  let { id } = req.params;
  let announcement = await Announcement.findById(id);

  return res.json(announcement);
};

const create = async (req, res) => {
  try {
    let data = req.body;
    await Announcement.create(data);
    res.json({
      status: true,
      msg: "Successfully created",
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
    let data = req.body;
    await Announcement.findByIdAndUpdate(id, data);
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

const remove = async (req, res) => {
  try {
    let { id } = req.params;
    await Announcement.findByIdAndDelete(id);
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

const fetchNewAnnouncements = async (req, res) => {
  const { userId } = req.params;
  const user = await User.findById(userId);
  let match = {
    "history.user": {
      $ne: mongoose.Types.ObjectId(userId),
    },
  };

  if (user.role === "agent") {
    match["$or"] = [
      {
        type: "agents",
      },
      {
        type: "agent",
        agents: {
          $in: [user._id]
        }
      },
      {
        type: "visa_group",
        visaGroups: {
          $in: ["all", user.category.toString()],
        },
      },
      {
        type: "irflight_group",
        irflightGroups: {
          $in: ["all", user.group.toString()],
        },
      },
    ];
  } else if (user.role === "staff") {
    match.type = "staffs";
  }

  const announcements = await Announcement.aggregate([
    {
      $lookup: {
        from: "announcehistories",
        localField: "_id",
        foreignField: "announcement",
        as: "history",
      },
    },
    {
      $match: match,
    },
    {
      $sort: {
        createdAt: -1,
      },
    },
  ]);

  return res.json(announcements);
};

const readAnnouncement = async (req, res) => {
  try {
    const body = req.body;
    await AnnounceHistory.create({
      announcement: body.announceId,
      user: body.userId,
    });

    return res.json({
      status: true,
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
  fetchNewAnnouncements,
  readAnnouncement,
};
