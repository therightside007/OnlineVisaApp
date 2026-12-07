const mongoose = require("mongoose");

const OnlinePaymentSchema = mongoose.Schema(
  {
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    invoiceNo: {
      type: String,
      unique: true,
      required: true,
    },
    stripeAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StripeAccount",
    },
    amount: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: "GBP",
    },
    name: {
      type: String,
    },
    email: {
      type: String,
    },
    phone: {
      type: String,
    },
    transactionId: {
      type: String,
    },
    status: {
      type: String,
      default: "pending",
    },
    qrCode: {
      type: String,
    },
    pdf: {
      type: String,
    },
    issuedDate: {
      type: Date,
      required: true,
      default: Date.now(),
    },
    paidDate: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const OnlinePayment = mongoose.model("OnlinePayment", OnlinePaymentSchema);

module.exports = OnlinePayment;
