const mongoose = require("mongoose");

const AnnouncementSchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["agents", "agent", "visa_group", "irflight_group", "staffs"],
      default: "agents",
    },
    agents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    visaGroups: {
      type: Array,
    },
    irflightGroups: {
      type: Array,
    },
  },
  {
    timestamps: true,
  }
);

const Announcement = mongoose.model("Announcement", AnnouncementSchema);

module.exports = Announcement;
