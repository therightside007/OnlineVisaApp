const mongoose = require('mongoose');

const VerifyTokenSchema = mongoose.Schema({
    email: {
        type: String,
        required: true
    },
    token: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

const VerifyToken = mongoose.model('VerifyToken', VerifyTokenSchema);

module.exports = VerifyToken;