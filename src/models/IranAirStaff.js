const mongoose = require('mongoose');

const IranAirStaffSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    type: {
        type: String,
        enum: ['ir', 'uk'],
        default: 'uk'
    }
}, {
    timestamps: true
});

const IranAirStaff = mongoose.model('IranAirStaff', IranAirStaffSchema);

module.exports = IranAirStaff;