const express = require('express')
const path = require('path')
const multer = require('multer')
const companyStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/invoices')
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname))
    }
})
const companyUpload = multer({ storage: companyStorage })

const router = express.Router()
const GeneralInvoiceCtrl = require('../../controllers/crms/GeneralInvoiceController')

router.get('/companies', GeneralInvoiceCtrl.fetchCompanies)
router.get('/companies/:id', GeneralInvoiceCtrl.fetchCompanyById)
router.post('/companies', companyUpload.single('logo'), GeneralInvoiceCtrl.createCompany)
router.put('/companies/:id', companyUpload.single('logo'), GeneralInvoiceCtrl.updateCompany)
router.delete('/companies/:id', GeneralInvoiceCtrl.deleteCompany)
router.get('/banks', GeneralInvoiceCtrl.fetchBanks)
router.get('/banks/:id', GeneralInvoiceCtrl.fetchBankById)
router.post('/banks', GeneralInvoiceCtrl.createBank)
router.put('/banks/:id', GeneralInvoiceCtrl.updateBank)
router.delete('/banks/:id', GeneralInvoiceCtrl.deleteBank)
router.get('/', GeneralInvoiceCtrl.fetchInvoices)
router.get('/:id', GeneralInvoiceCtrl.fetchInvoiceById)
router.get('/:id/duplicate', GeneralInvoiceCtrl.duplicateInvoice)
router.post('/', GeneralInvoiceCtrl.createInvoice)
router.put('/:id', GeneralInvoiceCtrl.updateInvoice)
router.put('/:id/mark-as-paid', GeneralInvoiceCtrl.updatePaidStatus)
router.put('/:id/partial-payment', GeneralInvoiceCtrl.updatePartialPayment)
router.put('/:id/send-email', GeneralInvoiceCtrl.sendEmail)
router.put('/:id/send-sms', GeneralInvoiceCtrl.sendSMS)
router.delete('/:id', GeneralInvoiceCtrl.deleteInvoice)

module.exports = router
