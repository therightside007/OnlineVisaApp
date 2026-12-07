const express = require("express");
const router = express.Router();
const ReferralSettingCtrl = require("../../controllers/crms/ReferralSettingController");

router.get("/", ReferralSettingCtrl.fetch)
router.get("/:id", ReferralSettingCtrl.fetchById)
router.post("/", ReferralSettingCtrl.create)
router.put("/:id", ReferralSettingCtrl.update)
router.delete("/:id", ReferralSettingCtrl.remove)

module.exports = router;