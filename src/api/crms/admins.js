const express = require("express");
const router = express.Router();
const AdminCtrl = require("../../controllers/crms/AdminController");

router.post("/", AdminCtrl.create);

router.get("/", AdminCtrl.fetch);
router.get("/active-admin", AdminCtrl.fetchActiveAdmin);
router.get("/available-admins", AdminCtrl.fetchAvailableAdmins);
router.get("/:id", AdminCtrl.fetchById);
router.put("/:id", AdminCtrl.update);
router.put('/:id/status', AdminCtrl.updateStatus);
router.delete("/:id", AdminCtrl.remove);

module.exports = router;