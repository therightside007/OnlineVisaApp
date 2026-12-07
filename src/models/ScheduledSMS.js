const mongoose = require('mongoose');

const ScheduledSMSSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    application: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Application'
    },
    phone: {
        type: String,
        required: true
    },
    note: {
        type: String
    },
    scheduleAt: {
        type: Date
    }
}, {
    timestamps: true
});

const ScheduledSMS = mongoose.model('ScheduledSMS', ScheduledSMSSchema);

module.exports = ScheduledSMS;