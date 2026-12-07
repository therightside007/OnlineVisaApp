const mongoose = require('mongoose')

const FlightBookingSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    staff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    travelType: {
        type: String,
        enum: ['one-way', 'round-way'],
        default: 'one-way'
    },
    airline: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'FlightAirline'
    },
    from: {
        type: String,
        required: true
    },
    to: {
        type: String,
        required: true,
    },
    departureDate: {
        type: Date,
        required: true
    },
    fromDepartureTime: {
        type: Date,
        required: true
    },
    fromArrivalTime: {
        type: Date,
        required: true
    },
    returnDate: {
        type: Date
    },
    toDepartureTime: {
        type: Date
    },
    toArrivalTime: {
        type: Date
    },
    adults: {
        type: Number,
        default: 0
    },
    children: {
        type: Number,
        default: 0
    },
    infants: {
        type: Number,
        default: 0
    },
    totalPrice: {
        type: Number,
        required: true,
        default: 0
    },
    qrcode: {
        type: String
    },
    pdf: {
        type: String
    }
}, {
    timestamps: true
});

const FlightBooking = mongoose.model('FlightBooking', FlightBookingSchema);

module.exports = FlightBooking;