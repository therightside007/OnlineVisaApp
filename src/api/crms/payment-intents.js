const express = require('express');
const router = express.Router();
const PaymentIntentCtrl = require("../../controllers/crms/PaymentIntentCtrl")

router.get("/", PaymentIntentCtrl.fetch)
router.get("/:id", PaymentIntentCtrl.fetchById)
router.post("/payment-intents-by-ids", PaymentIntentCtrl.fetchByIds);
router.post("/:id/confirm-print", PaymentIntentCtrl.confirmPrint);

module.exports = router;