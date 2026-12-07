const mongoose = require('mongoose');

const FlightDestinationSchema = mongoose.Schema({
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

const FlightDestination = mongoose.model('FlightDestination', FlightDestinationSchema);
module.exports = FlightDestination;