const mongoose = require('mongoose');

const FlightAirlineSchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    airlineType: {
        type: String,
        enum: ['internal', 'international', 'iran-air'],
        default: 'internal'
    }
}, {
    timestamps: true
});

const FlightAirline = mongoose.model('FlightAirline', FlightAirlineSchema);
module.exports = FlightAirline;