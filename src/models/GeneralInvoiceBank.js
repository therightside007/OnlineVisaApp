const mongoose = require('mongoose')
const validator = require('validator')

const GeneralInvoiceBankSchema = mongoose.Schema({
  beneficiary: {
    type: String
  },
  accountNo: {
    type: String
  },
  sortCode: {
    type: String
  },
  currency: {
    type: String
  }
})

const GeneralInvoiceBank = mongoose.model(
  'GeneralInvoiceBank',
  GeneralInvoiceBankSchema
)

module.exports = GeneralInvoiceBank
