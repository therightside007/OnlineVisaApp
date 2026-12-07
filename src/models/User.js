const mongoose = require("mongoose");

const UserSchema = mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    nickName: {
      type: String,
    },
    corpName: {
      type: String,
    },
    email: {
      type: String,
      required: true,
      match: /.+\@.+\..+/,
      unique: true,
    },
    phone: {
      type: String,
    },
    country: {
      type: String,
    },
    city: {
      type: String,
    },
    address: {
      type: String,
    },
    website: {
      type: String,
    },
    password: {
      type: String,
      required: true,
    },
    plainPassword: {
      type: String,
      required: true,
    },
    avatar: {
      type: String,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
    },
    stripeAccount: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StripeAccount",
    },
    currency: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Currency",
    },
    credit: {
      type: Number,
      default: 100,
    },
    overdraft: {
      type: Number,
      default: 0,
    },
    isOverdraft: {
      type: Boolean,
      default: true,
    },
    status: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: [
        "super_admin",
        "admin",
        "flight",
        "hotel",
        "treatment",
        "staff",
        "agent",
      ],
      default: "agent",
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    unavailableFrom: {
      type: Date,
    },
    unavailableTo: {
      type: Date,
    },
    isCash: {
      type: Boolean,
      default: false,
    },
    isMailable: {
      type: Boolean,
      default: true,
    },
    costPerEmail: {
      type: Number,
      default: true,
    },
    isSMS: {
      type: Boolean,
      default: true,
    },
    costPerSMS: {
      type: Number,
      default: 0,
    },
    isBookingDisabled: {
      type: Boolean,
      default: false,
    },
    isApplicationDisabled: {
      type: Boolean,
      default: false,
    },
    paymentNotification: {
      type: Boolean,
      deafult: false,
    },
    secretKey: {
      type: String,
      default: "",
    },
    is2FAEnabled: {
      type: Boolean,
      default: false,
    },
    showClasses: {
      type: Boolean,
      deafult: false,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", UserSchema);

module.exports = User;
