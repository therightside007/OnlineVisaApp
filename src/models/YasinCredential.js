const mongoose = require('mongoose')

const YasinCredentialSchema = mongoose.Schema({
    username: {
        type: String
    },
    password: {
        type: String
    },
    contactEmail: {
        type: String
    },
    contactPhoneDialCode: {
        type: String
    },
    contactPhoneNumber: {
        type: String
    }
}, {
    timestamps: true
})

const YasinCredential = mongoose.model('YasinCredential', YasinCredentialSchema)

module.exports = YasinCredential;