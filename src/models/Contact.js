const mongoose = require("mongoose");

const ContactSchema = mongoose.Schema({
    firstName: {
        type: String
    },
    lastName: {
        type: String
    },
    email: {
        type: String,
        required: true,
        match: /.+\@.+\..+/
    },
    phone: {
        type: String
    },
    reason: {
        type: String,
        required: true
    },
    message: {
        type: String
    },
    isRead: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

const Contact = mongoose.model("Contact", ContactSchema);

module.exports = Contact;