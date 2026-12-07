const mongoose = require('mongoose')

const BaggageWeightSchema = mongoose.Schema({
    paxType: {
        type: String,
        enum: ['ADT', 'CHD', 'INF', 'SRC', 'YTH'],
        default: 'ADT'
    },
    cabinClassCode: {
        type: String,
        enum: ['J', 'Y'],
        default: 'J'
    },
    UKBaggageWeight: {
        type: Number,
        default: 40
    },
    IRBaggageWeight: {
        type: Number,
        default: 30
    },
    extraBaggageWeight: {
        type: Number,
        default: 10
    }
}, {
    timestamps: true
})

const BaggageWeight = mongoose.model('BaggageWeight', BaggageWeightSchema)

module.exports = BaggageWeight