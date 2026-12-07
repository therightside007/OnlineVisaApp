const mongoose = require('mongoose')

const SmsReceiptSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    phone: {
        type: String
    },
    application: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Application"
    },
    cost: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

const SmsReceipt = mongoose.model('SmsReceipt', SmsReceiptSchema);

module.exports = SmsReceipt;