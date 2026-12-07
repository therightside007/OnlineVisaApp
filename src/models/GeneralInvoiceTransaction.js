const mongoose = require('mongoose')

const GeneralInvoiceTransactionSchema = mongoose.Schema({
    orderNo: {
        type: String,
        required: true
    },
    invoice: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'GeneralInvoice'
    },
    amount: {
        type: Number
    }
}, {
    timestamps: true
});

const GeneralInvoiceTransaction = mongoose.model('GeneralInvoiceTransaction', GeneralInvoiceTransactionSchema)

module.exports = GeneralInvoiceTransaction