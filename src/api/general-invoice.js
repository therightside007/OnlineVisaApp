const express = require('express')
const path = require('path')
const router = express.Router()
const GeneralInvoiceCtrl = require('../controllers/GeneralInvoiceController')

router.get('/get-payment-info/:id', GeneralInvoiceCtrl.getPaymentInfo)
router.post('/process', GeneralInvoiceCtrl.process)

module.exports = router