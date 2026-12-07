const express = require("express");
const router = express.Router();
const MissionCtrl = require("../../controllers/crms/MissionController");

router.get("/", MissionCtrl.fetch);
router.post("/", MissionCtrl.create);
router.put("/:id", MissionCtrl.update);
router.delete("/:id", MissionCtrl.remove);

module.exports = router;