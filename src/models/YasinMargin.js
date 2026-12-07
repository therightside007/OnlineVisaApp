const mongoose = require('mongoose')

const YasinMarginSchema = mongoose.Schema({
    travelType: {
        type: String,
        enum: ['OneWay', 'GoReturn'],
        default: 'OneWay'
    },
    cabinType: {
        type: String,
        enum: ['Economy', 'Business'],
        default: 'Economy'
    },
    adult: {
        type: Number,
        default: 0
    },
    child: {
        type: Number,
        default: 0
    },
    infant: {
        type: Number,
        default: 0
    },
    currency: {
        type: String,
        enum: ['USD', 'CAD', 'EURO', 'GBP'],
        default: 'GBP'
    }
}, {
    timestamps: true
})

const YasinMargin = mongoose.model('YasinMargin', YasinMarginSchema)

module.exports = YasinMargin;