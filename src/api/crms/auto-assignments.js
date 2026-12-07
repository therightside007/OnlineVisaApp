const express = require("express");
const router = express.Router();
const AutoAssignCtrl = require("../../controllers/crms/AutoAssignController");

router.get("/", AutoAssignCtrl.fetch);
router.get('/get-auto-assign-status', AutoAssignCtrl.fetchAutoAssignStatus);
router.post("/", AutoAssignCtrl.create);
router.put("/auto-assign-status", AutoAssignCtrl.updateAutoAssignStatus)
router.put("/:id", AutoAssignCtrl.update);
router.delete("/:id", AutoAssignCtrl.remove);

module.exports = router;
