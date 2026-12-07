const mongoose = require('mongoose')

const GeneralInvoiceCompanySchema = mongoose.Schema({
  logo: {
    type: String
  },
  name: {
    type: String
  },
  address: {
    type: String
  },
  email: {
    type: String
  },
  phone: {
    type: String
  }
})

const GeneralInvoiceCompany = mongoose.model(
  'GeneralInvoiceCompany',
  GeneralInvoiceCompanySchema
)

module.exports = GeneralInvoiceCompany