const mongoose = require('mongoose');

const ScheduledEmailSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    application: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Application'
    },
    email: {
        type: String,
        email: true,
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

const ScheduledEmail = mongoose.model('ScheduledEmail', ScheduledEmailSchema);

module.exports = ScheduledEmail;