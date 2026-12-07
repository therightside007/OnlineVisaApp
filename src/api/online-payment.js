const express = require('express');
const router = express.Router();
const OnlinePaymentCtrl = require('../controllers/OnlinePaymentController')

router.get('/get-payment-info/:id', OnlinePaymentCtrl.getPaymentInfo);
router.get('/:id', OnlinePaymentCtrl.fetchById);
router.post('/process', OnlinePaymentCtrl.process);

module.exports = router;