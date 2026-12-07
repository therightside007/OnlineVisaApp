const mongoose = require("mongoose");

const MissionSchema = mongoose.Schema({
  name: {
    type: String,
    required: true
  }, 
  country: {
    type: String
  }  
}, {
    timestamps: true
});

const Mission = mongoose.model("Mission", MissionSchema);

module.exports = Mission;