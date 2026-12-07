const mongoose = require('mongoose')

const IranAirCredentialSchema = mongoose.Schema({
    ukUsername: {
        type: String
    },
    ukPassword: {
        type: String
    },
    irUsername: {
        type: String
    },
    irPassword: {
        type: String
    },
    issuedByName: {
        type: String
    },
    issuedByPhone: {
        type: String
    },
    email: {
        type: String,
        required: false
    },
    mobileDialCode: {
        type: String,
        required: false
    },
    mobile: {
        type: String,
        required: false
    },
    telephoneDialCode: {
        type: String,
        required: false
    },
    telephone: {
        type: String,
        required: false
    },
    domain: {
        type: String,
        required: false
    },
    remainTime: {
        type: String,
        required: false
    },
    statusRemaingTime: {
        type: Boolean,
        required: false
    },
    showClasses: {
        type: Boolean,
        default: false,
        required: false
    }
}, {
    timestamps: true
})

const IranAirCredential = mongoose.model('IranAirCredential', IranAirCredentialSchema)

module.exports = IranAirCredential;