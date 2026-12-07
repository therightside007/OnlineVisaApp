const express = require("express");
const router = express.Router();
const AgentCtrl = require("../../controllers/crms/AgentController");
const AgentPayoutCtrl = require("../../controllers/crms/AgentPayoutController")

router.post("/", AgentCtrl.create);
router.post("/charge", AgentCtrl.charge);
router.post("/confirm-charge", AgentCtrl.confirmCharge);
router.get("/", AgentCtrl.fetch);
router.get("/init", AgentCtrl.init);
router.get("/payouts", AgentPayoutCtrl.fetch);
router.get("/payouts/:id", AgentPayoutCtrl.fetchById)
router.post("/payouts/fetch-payouts-by-ids", AgentPayoutCtrl.fetchByIds);
router.post("/payouts/:id/confirm-print", AgentPayoutCtrl.confirmPrint);
router.get("/action-logs", AgentCtrl.fetchActionLogs);
router.get("/:id", AgentCtrl.fetchById);
router.put("/:id", AgentCtrl.update);
router.delete("/:id", AgentCtrl.remove);
router.post('/send-mail-sms', AgentCtrl.sendMailAndSms);
module.exports = router;