const mongoose = require('mongoose');

const YasinAirBookSchema = mongoose.Schema({
    pnr: {
        type: String
    },
    reserveId: {
        type: String
    },
    staff: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    travelType: {
        type: String,
        enum: ['OneWay', 'GoReturn'],
        default: 'OneWay'
    },
    cabinType: {
        type: String,
        enum: ['Business', 'Economy'],
        default: 'Economy'
    },
    departFlight: {
        type: mongoose.Schema.Types.Mixed
    },
    arrivalFlight: {
        type: mongoose.Schema.Types.Mixed
    },
    actualPerPaxType: {
        type: mongoose.Schema.Types.Mixed
    },
    pricePerPaxType: {
        type: mongoose.Schema.Types.Mixed
    },
    currency: {
        type: String,
        enum: ['GBP', 'EURO', 'USD'],
        default: 'GBP'
    },
    totalPrice: {
        type: Number
    },
    passengers: {
        type: Array
    },
    adultCount: {
        type: Number,
        default: 1
    },
    childCount: {
        type: Number,
        default: 0
    },
    infantCount: {
        type: Number,
        default: 0
    },
    contactEmail: {
        type: String
    },
    contactPhone: {
        type: String
    },
    contactDescription: {
        type: String,
        required: false
    },
    paymentLink: {
        type: String
    },
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'cancelled'],
        default: 'pending'
    },
    isReadByAgent: {
        type: Boolean,
        default: false
    },
    isReadByStaff: {
        type: Boolean,
        default: false
    },
    isReadByAdmin: {
        type: Boolean,
        default: false
    },
    isReadBySuperAdmin: {
        type: Boolean,
        default: false
    },
    tickets: {
        type: Array,
        default: []
    },
    reason: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

const YasinAirBook = mongoose.model('YasinAirBook', YasinAirBookSchema)

module.exports = YasinAirBook;