const mongoose = require('mongoose')
const validator = require('validator')

const GeneralInvoiceSchema = mongoose.Schema({
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GeneralInvoiceCompany',
    required: true
  },
  invoiceNo: {
    type: String,
    unique: true,
    required: true
  },
  clientName: {
    type: String,
    required: true
  },
  clientAddress: {
    type: String
  },
  clientPhone: {
    type: String
  },
  clientEmail: {
    type: String
  },
  issuedDate: {
    type: Date,
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  paidDate: {
    type: Date
  },
  bank: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GeneralInvoiceBank'
  },
  status: {
    type: String,
    enum: ['pending', 'partial-paid', 'paid'],
    default: 'pending'
  },
  paidAmount: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  descriptions: {
    type: Array,
    required: true
  },
  note: {
    type: String
  },
  pdf: {
    type: String
  },
  qrcode: {
    type: String
  }
}, {
  timestamps: true
})

const GeneralInvoice = mongoose.model('GeneralInvoice', GeneralInvoiceSchema)

module.exports = GeneralInvoice
