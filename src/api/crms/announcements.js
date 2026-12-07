const express = require("express");
const router = express.Router();
const AnnouncementCtrl = require("../../controllers/crms/AnnouncementCtrl");

router.get("/", AnnouncementCtrl.fetch);
router.get("/:id", AnnouncementCtrl.fetchById);
router.get('/new/:userId', AnnouncementCtrl.fetchNewAnnouncements);
router.post("/", AnnouncementCtrl.create);
router.put('/read', AnnouncementCtrl.readAnnouncement);
router.put("/:id", AnnouncementCtrl.update);
router.delete("/:id", AnnouncementCtrl.remove);


module.exports = router;