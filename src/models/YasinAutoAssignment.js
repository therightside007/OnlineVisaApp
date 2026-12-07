const mongoose = require("mongoose");

const YasinAutoAssignmentSchema = mongoose.Schema(
  {
    staff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    days: {
      type: Array,
    },
    fromTime: {
      type: String,
    },
    toTime: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

const YasinAutoAssignment = mongoose.model(
  "YasinAutoAssignment",
  YasinAutoAssignmentSchema
);

module.exports = YasinAutoAssignment;
