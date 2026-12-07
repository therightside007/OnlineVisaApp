const mongoose = require('mongoose');

const EmailReceiptSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    email: {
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

const EmailReceipt = mongoose.model('EmailReceipt', EmailReceiptSchema);

module.exports = EmailReceipt;