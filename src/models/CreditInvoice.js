const mongoose = require('mongoose');

const CreditInvoiceSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    amount: {
        type: Number,
        required: true
    },
    previousOverdraft: {
        type: Number,
        required: true
    },
    availableOverdraft: {
        type: Number,
        required: true
    },
    note: {
        type: String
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

const CreditInvoice = mongoose.model('CreditInvoice', CreditInvoiceSchema);

module.exports = CreditInvoice;