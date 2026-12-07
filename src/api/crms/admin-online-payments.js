const express = require("express");
const router = express.Router();
module.exports = router;
const AdminOnlinePaymentCtrl = require("../../controllers/crms/AdminOnlinePaymentController");

router.get("/", AdminOnlinePaymentCtrl.fetch);
router.get("/recent", AdminOnlinePaymentCtrl.fetchRecent);
router.get("/:id", AdminOnlinePaymentCtrl.fetchById);
router.post("/", AdminOnlinePaymentCtrl.create);
router.post("/send-email", AdminOnlinePaymentCtrl.sendEmail);
router.post("/send-sms", AdminOnlinePaymentCtrl.sendSms);
router.put("/:id", AdminOnlinePaymentCtrl.update);
router.delete("/:id", AdminOnlinePaymentCtrl.remove);

module.exports = router;
