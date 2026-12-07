const mongoose = require('mongoose');

const IranAirCancellationFeeSchema = mongoose.Schema({
    group: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group'
    },
    currency: {
        type: String,
        enum: ['GBP', 'EURO', 'USD'],
        default: 'GBP'
    },
    price: {
        type: Number,
        default: 0 
    }
}, {
    timestamps: true
});

const IranAirCancellationFee = mongoose.model('IranAirCancellationFee', IranAirCancellationFeeSchema);

module.exports = IranAirCancellationFee;