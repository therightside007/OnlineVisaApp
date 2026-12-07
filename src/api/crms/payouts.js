const express = require("express");
const router = express.Router();
const PayoutCtrl = require("../../controllers/crms/PayoutController");

router.get("/", PayoutCtrl.fetch);
router.get("/:id", PayoutCtrl.fetchById)
router.post("/fetch-payouts-by-ids", PayoutCtrl.fetchByIds)
router.post("/:id/confirm-print", PayoutCtrl.confirmPrint);

module.exports = router;