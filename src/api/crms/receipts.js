const express = require('express');
const router = express.Router();
const ReceiptCtrl = require('../../controllers/crms/ReceiptController');

router.get('/', ReceiptCtrl.fetch);
router.get('/online', ReceiptCtrl.onlineFetch);
router.get('/payout/:id', ReceiptCtrl.fetchById)
router.post('/export', ReceiptCtrl.fetchAllById);
router.post('/', ReceiptCtrl.create);
router.put('/:id', ReceiptCtrl.update);
router.delete('/:id', ReceiptCtrl.remove);
router.get('/email', ReceiptCtrl.fetchEmailReceipts);
router.post('/email-export', ReceiptCtrl.emailExport);
router.get('/sms', ReceiptCtrl.fetchSMSReceipts);
router.post('/sms-export', ReceiptCtrl.smsExport);
router.get('/payout', ReceiptCtrl.payout);

module.exports = router;