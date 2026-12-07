const mongoose = require('mongoose');

const PayoutSchema = mongoose.Schema({
    received: {
        type: Date
    },
    amount: {
        type: Number,
        required: true
    },
    currency: {
        type: String,
        required: true
    },
    status: {
        type: String,
        required: true
    },
    payoutDate: {
        type: Date,
        required: true
    },
    transactionId: {
        type: String,
        required : true
    }
}, {
    timestamps: true
});

const Payout = mongoose.model('Payout', PayoutSchema)

module.exports = Payout;