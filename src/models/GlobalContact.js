const mongoose = require('mongoose');

const GlobalContactSchema = mongoose.Schema({
    firstName: {
        type: String,
        required: true
    },
    lastName: {
        type: String,
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    application: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Application'
    },
    ref: {
        type: String,
        required: true
    },
    password: {
        type: String,
        required: true
    },
    passportPhoto: {
        type: Boolean,
        default: false
    },
    personalPhoto: {
        type: Boolean,
        default: false
    },
    other: {
        type: Boolean,
        default: false
    },
    note: {
        type: String
    },
    role: {
        type: String,
        default: 'global'
    },
    isEnd: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

const GlobalContact = mongoose.model('GlobalContact', GlobalContactSchema);

module.exports = GlobalContact;