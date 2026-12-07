const mongoose = require('mongoose')

const AnnounceHistorySchema = mongoose.Schema({
    announcement: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Announcement'
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
})

const AnnounceHistory = mongoose.model('AnnounceHistory', AnnounceHistorySchema);

module.exports = AnnounceHistory;

