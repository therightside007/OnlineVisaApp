const mongoose = require('mongoose')

const GroupSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true
    },
    status: {
      type: Boolean,
      default: true
    },
    booking: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
)

const Group = mongoose.model('Group', GroupSchema)

module.exports = Group
