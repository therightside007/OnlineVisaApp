const mongoose = require("mongoose");

const AgentPayoutHistorySchema = mongoose.Schema(
  {
    payoutId: {
      type: String,
      required: true,
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

const AgentPayoutHistory = mongoose.model(
  "AgentPayoutHistory",
  AgentPayoutHistorySchema
);

module.exports = AgentPayoutHistory;
