const mongoose = require('mongoose')

const ExchangeRateSchema = mongoose.Schema({
    baseCurrency: {
        type: String,
        required: true,
        default: 'GBP'
    },
    targetCurrency: {
        type: String,
        required: true,
        unique: true
    },
    rate: {
        type: Number,
        required: true
    }
}, {
    timestamps: true
});

const ExchangeRate = mongoose.model('ExchangeRate', ExchangeRateSchema)

module.exports = ExchangeRate