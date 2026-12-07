const mongoose = require('mongoose');

const ReceiptSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    totalPaid: {
        type: Number,
        required: true
    },
    previousCredit: {
        type: Number,
        required: true,
        default: 0
    },
    totalCredit: {
        type: Number,
        required: true
    },
    currency: {
        type: String,
        required: true
    },
    isDeduction: {
        type: Boolean,
        default: false
    },
    paymentType: {
        type: String,
        enum: ['online', 'cash', 'payment-link'],
        default: 'online'
    },
    qrcode: {
        type: String
    },
    pdf: {
        type: String
    },
    note: {
        type: String
    },
    referenceId: {
        type: String
    },
    transactionId: {
        type: String
    },
    status: {
        type: String,
        default: 'Successful'
    },
    receivedDate: {
        type: Date
    }
}, {
    timestamps: true 
});

const Receipt = mongoose.model('Receipt', ReceiptSchema);

module.exports = Receipt;



