const express = require("express");
const router = express.Router();
const ReferralLinkCtrl = require("../../controllers/crms/ReferralLinkController")

router.get("/", ReferralLinkCtrl.fetch);
router.get("/:id", ReferralLinkCtrl.fetchById)
router.put("/:id", ReferralLinkCtrl.update);

module.exports = router;