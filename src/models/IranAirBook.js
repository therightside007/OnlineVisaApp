const mongoose = require('mongoose')

const IranAirBookSchema = mongoose.Schema({
    referenceId: {
        type: String
    },
    by: {
        type: String,
        enum: ['global', 'agent'],
        default: 'global'
    },
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    email: {
        type: String
    },
    phone: {
        type: String
    },
    pnr: {
        type: String,
        required: true
    },
    passengerEmail: {
        type: String
    },
    passengerPhone: {
        type: String
    },
    flightType: {
        type: String
    },
    departFlight: {
        type: mongoose.Schema.Types.Mixed
    },
    arrivalFlight: {
        type: mongoose.Schema.Types.Mixed
    },
    adults: {
        type: Number,
        default: 0
    },
    childs: {
        type: Number,
        default: 0
    },
    infants: {
        type: Number,
        default: 0
    },
    seniors: {
        type: Number,
        default: 0
    },
    youths: {
        type: Number,
        default: 0
    },
    data: {
        type: mongoose.Schema.Types.Mixed
    },
    ticket: {
        type: String,
        required: false
    },
    qrcode: {
        type: String,
        required: false
    },
    orderNumber: {
        type: String
    },
    status: {
        type: String,
        enum: ['pending', 'approve', 'archive', 'delayed', 'cancelled'],
        default: 'pending'
    },
    extraBaggagePrices: {
        type: Array
    },
    passengerPrices: {
        type: Array
    },
    totalAmount: {// amount to pay into homares
        type: Number,
        default: 0
    },
    actualExtraBaggagePrices: {
        type: Array
    },
    actualPassengerPrices: {
        type: Array
    },
    actualTotalAmount: {// amount to pay into our app
        type: Number,
        default: 0
    },
    currency: {
        type: String
    },
    actualCurrency: {
        type: String
    },
    isPaid: {
        type: Boolean,
        default: false
    },
    wheelchairs: [],
    departCheckInDateTimeStr: {
        type: String
    },
    arrivalCheckInDateTimeStr: {
        type: String
    },
    isRefunded: {
        type: Boolean,
        default: false
    },
    paidAt: {
        type: Date
    },
    accountLoginState: {
        type: String
    },
    isInTwoDays: {
        type: Boolean,
        default: false
    },
    releaseTimeLimit: {
        type: String
    },
    note: {
        type: String
    }
}, {
    timestamps: true
})

const IranAirBook = mongoose.model('IranAirBook', IranAirBookSchema)

module.exports = IranAirBook;
