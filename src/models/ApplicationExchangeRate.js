const mongoose = require("mongoose");

const ApplicationExchangeRateSchema = mongoose.Schema(
  {
    baseCurrency: {
      type: String,
      required: true,
      default: "GBP",
    },
    currency: {
      type: String,
      required: true,
      unique: true,
    },
    rate: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const ApplicationExchangeRate = mongoose.model(
  "ApplicationExchangeRate",
  ApplicationExchangeRateSchema
);

module.exports = ApplicationExchangeRate;
