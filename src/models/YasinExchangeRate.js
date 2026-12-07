const mongoose = require('mongoose')

const YasinExchangeRateSchema = mongoose.Schema({
    baseCurrency: {
        type: String,
        required: true,
        unique: true
    },
    targetCurrency: {
        type: String,
        default: 'IRR',
        required: true
    },
    rate: {
        type: Number,
        required: true
    }
}, {
    timestamps: true
});

const YasinExchangeRate = mongoose.model('YasinExchangeRate', YasinExchangeRateSchema)

module.exports = YasinExchangeRate