const mongoose = require("mongoose");

const GeneratedLinkPayoutHistorySchema = mongoose.Schema(
  {
    payoutId: {
      type: String,
      required: true,
    },
    stripeAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StripeAccount",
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

const GeneratedLinkPayoutHistory = mongoose.model(
  "GeneratedLinkPayoutHistory",
  GeneratedLinkPayoutHistorySchema
);

module.exports = GeneratedLinkPayoutHistory;
