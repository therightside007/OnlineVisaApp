const express = require("express");
const router = express.Router();
const AdminOnlinePaymentCtrl = require("../controllers/AdminOnlinePaymentController");

router.get(`/get-payment-info/:id`, AdminOnlinePaymentCtrl.getPaymentInfo);
router.get("/:id", AdminOnlinePaymentCtrl.fetchById);
router.post("/process", AdminOnlinePaymentCtrl.process);

module.exports = router;