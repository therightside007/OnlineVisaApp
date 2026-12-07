const mongoose = require("mongoose");

const ReferralSettingSchema = mongoose.Schema(
  {
    country: {
      type: String,
      enum: ["US", "CA", "UK", "EU"],
      required: true,
    },
    amount: {
      type: Number,
      default: 0,
    },
    status: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const ReferralSetting = mongoose.model(
  "ReferralSetting",
  ReferralSettingSchema
);

module.exports = ReferralSetting;
