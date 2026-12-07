const express = require("express");
const router = express.Router();
const path = require("path");
const multer = require("multer");
const CommunicationCtrl = require("../../controllers/crms/CommunicationController");
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/message_file")
  },
  filename: function (req, file, cb) {
    cb(null, 'message_' + Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({
  storage, limits: {
    fileSize: 256000000,
  },
});

router.get("/contacts", CommunicationCtrl.getContacts);
router.get("/messages", CommunicationCtrl.getMessages);
router.post("/messages", upload.fields([{
  name: 'attachments',
  maxCount: 20
}]), CommunicationCtrl.saveMessage);
router.post("/read-all", CommunicationCtrl.readAllMessages);

module.exports = router;