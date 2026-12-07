const mongoose = require("mongoose");

const FaqSchema = mongoose.Schema({
  enQuestion: {
    type: String,
    required: true,
  },
  enAnswer: {
    type: String,
  },
  arQuestion: {
    type: String,
    required: true,
  },
  arAnswer: {
    type: String,
  },
});

const Faq = mongoose.model("Faq", FaqSchema);

module.exports = Faq;
