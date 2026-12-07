const mongoose = require('mongoose');

const GlobalCommunicationSchema = mongoose.Schema({
    global: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'GlobalContact'
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    sender: {
        type: String,
        enum: ['global', 'user']
    },
    receiver: {
        type: String,
        enum: ['global', 'user']
    },
    text: {
        type: String
    },
    isSeen: {
        type: Boolean,
        default: false
    },
    attachments: {
        type: Array,
        default: []
    }
}, {
    timestamps: true
});

const GlobalCommunication = mongoose.model('GlobalCommunication', GlobalCommunicationSchema);

module.exports = GlobalCommunication;