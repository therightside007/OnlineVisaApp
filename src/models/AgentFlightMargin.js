const mongoose = require("mongoose");

const AgentFlightMarginSchema = mongoose.Schema(
  {
    cabinClassCode: {
      type: String,
      enum: ['Y', 'J', 'Y-J', 'J-Y'],
      default: 'Y'
    },
    searchType: {
      type: String,
      enum: ['OW', 'RT'],
      default: 'OW'
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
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
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

const AgentFlightMargin = mongoose.model(
  "AgentFlightMargin",
  AgentFlightMarginSchema
);

module.exports = AgentFlightMargin;
