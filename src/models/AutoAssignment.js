const mongoose = require("mongoose");

const AutoAssignmentSchema = mongoose.Schema(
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

const AutoAssignment = mongoose.model("AutoAssignment", AutoAssignmentSchema);

module.exports = AutoAssignment;
