const express = require("express");
const router = express.Router();
const OnlinePaymentCtrl = require("../../controllers/crms/OnlinePaymentController");

router.get("/", OnlinePaymentCtrl.fetch);
router.get("/recent", OnlinePaymentCtrl.fetchRecent);
router.get("/:id", OnlinePaymentCtrl.fetchById);
router.post("/", OnlinePaymentCtrl.create);
router.post("/send-email", OnlinePaymentCtrl.sendEmail);
router.post("/send-sms", OnlinePaymentCtrl.sendSms);
router.put("/:id", OnlinePaymentCtrl.update);
router.delete("/:id", OnlinePaymentCtrl.remove);

module.exports = router;