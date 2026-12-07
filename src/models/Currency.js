const mongoose = require("mongoose");

const CurrencySchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});


const Currency = mongoose.model("Currency", CurrencySchema);

module.exports = Currency;