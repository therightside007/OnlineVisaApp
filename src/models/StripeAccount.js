const mongoose = require('mongoose')

const StripeAccountSchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    publicKey: {
        type: String,
        required: true
    },
    secretKey: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

const StripeAccount = mongoose.model('StripeAccount', StripeAccountSchema)

module.exports = StripeAccount