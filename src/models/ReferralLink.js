const mongoose = require("mongoose");

const ReferralLinkSchema = mongoose.Schema(
  {
    referralCode: {
      type: String,
      unique: true,
    },
    clientName: {
      type: String
    },
    email: {
      type: String,
      match: /.+\@.+\..+/,
    },
    promoCode: {
      type: String,
      unique: true,
    },
    sharedCount: {
      type: Number,
      default: 0,
    },
    credit: {
      type: Number,
      default: 0,
    },
    country: {
      type: String,
      enum: ['US', 'CA', 'UK', 'EU']
    }
  },
  {
    timestamps: true,
  }
);

const ReferralLink = mongoose.model("ReferralLink", ReferralLinkSchema);

module.exports = ReferralLink;
