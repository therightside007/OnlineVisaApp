const mongoose = require("mongoose");

const VisaPriceSchema = mongoose.Schema({
    visaType: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisaType',
        required: true
    },
    country: {
        type: String,
        required: true
    },
    usd_price: {
        type: Number,
        default: 0,
        required: true
    },
    gbp_price: {
        type: Number,
        default: 0,
        required: true
    },
    eur_price: {
        type: Number,
        default: 0,
        required: true
    },
    cad_price: {
        type: Number,
        default: 0,
        required: true
    },
    status: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

const VisaPrice = mongoose.model('VisaPrice', VisaPriceSchema);

module.exports = VisaPrice;