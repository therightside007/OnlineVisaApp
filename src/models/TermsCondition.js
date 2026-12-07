const mongoose = require("mongoose");

const TermsConditionSchema = mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    subtitle: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

const TermsCondition = mongoose.model("TermsCondition", TermsConditionSchema);

module.exports = TermsCondition;