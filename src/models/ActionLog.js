const mongoose = require("mongoose");
const ActionLogSchema = mongoose.Schema({
    agent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    type: {
        type: String,
        enum: [
            "APPLY_VISA",
            "CANCEL_VISA",
            "CHANGE_VISA_TYPE",
            "DELETE_VISA",
            "BOOK_IRANAIR",
            "BOOK_YASINAIR",
            "CANCEL_YASINAIR",
            "ADD_CREDIT_E1",
            "ADD_CREDIT_E2",
            "DELETE_RECEIPT",
            "ADMINISTRATOR",
            "GENERATED_PAYMENT_LINK",
            "SEND_EMAIL",
            "SEND_SMS"
        ]
    },
    price: {
        type: Number
    },
    previousCredit: {
        type: Number
    },
    availableCredit: {
        type: Number
    }
}, {
    timestamps: true
});

const ActionLog = mongoose.model('ActionLog', ActionLogSchema);

module.exports = ActionLog;