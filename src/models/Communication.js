const mongoose = require("mongoose");

const CommunicationSchema = mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    text: {
        type: String,
    },
    isSeen: {
        type: Boolean,
        default: false
    },
    attachments: {
        type: Array,
        default: []
    },
    type: {
        type: String,
        enum: ['simple', 'flight', 'hotel'],
        default: 'simple'
    }
}, {
    timestamps: true
});

const Communication = mongoose.model('Communication', CommunicationSchema);

module.exports = Communication;