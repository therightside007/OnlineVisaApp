const mongoose = require("mongoose");

const GlobalBaggagePriceSchema = mongoose.Schema(
  {
    cabinClassCode: {
      type: String,
      enum: ['Y', 'J'],
      default: 'Y'
    },
    searchType: {
      type: String,
      enum: ['OW', 'RT'],
      default: 'OW'
    },
    adult: {
      type: Number,
      default: 0,
    },
    child: {
      type: Number,
      default: 0,
    },
    infant: {
      type: Number,
      default: 0,
    },
    senior: {
      type: Number,
      default: 0,
    },
    youth: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      required: true,
    },
    userType: {
      type: String,
      default: 1
    },
  },
  {
    timestamps: true,
  }
);

const GlobalBaggagePrice = mongoose.model(
  "GlobalBaggagePrice",
  GlobalBaggagePriceSchema
);

module.exports = GlobalBaggagePrice;
