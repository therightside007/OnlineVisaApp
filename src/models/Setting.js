const mongoose = require("mongoose");

const SettingSchema = mongoose.Schema({
  STRIPE_PRIVATE_KEY: {
    type: String,
  },
  STRIPE_SECRET_KEY: {
    type: String,
  },
  STRIPE_PRIVATE_KEY_AGENT: {
    type: String,
  },
  STRIPE_SECRET_KEY_AGENT: {
    type: String,
  },
  TWILIO_API_KEY: {
    type: String,
  },
  TWILIO_API_SECRET_KEY: {
    type: String,
  },
  TWILIO_PHONE: {
    type: String,
  },
  TWILIO_WHATSAPP_PHONE: {
    type: String,
  },
  SENDGRID_API_KEY: {
    type: String,
  },
  SENDGRID_USER: {
    type: String,
  },
  GOOGLE_MAP_API_KEY: {
    type: String,
  },
  IS_AUTO_ASSIGNMENT: {
    type: Boolean,
    default: false,
  },
  IS_YAS_AUTO_ASSIGNMENT: {
    type: Boolean,
    default: false,
  },
  EXCHANGE_RATE_API_KEY: {
    type: String,
  },
  IS_VISA_AUTO_EXCHANGE_RATE: {
    type: Boolean,
    default: false,
  },
  IS_AIR_AUTO_EXCHANGE_RATE: {
    type: Boolean,
    default: false,
  },
  IS_YAS_AUTO_EXCHANGE_RATE: {
    type: Boolean,
    default: false,
  },
  VISIBLE_HEADER_FOOTER: {
    type: Boolean,
    default: true,
  },
});

const Setting = mongoose.model("Setting", SettingSchema);

module.exports = Setting;
