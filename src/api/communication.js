const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const CommunicationCtrl = require('../controllers/CommunicationController');
const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        cb(null, "uploads/message_file")
    },
    filename: function(req, file, cb) {
        cb(null, 'message_' + Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

router.get('/messages', CommunicationCtrl.getMessages);
router.post('/login', CommunicationCtrl.login);
router.post('/messages', upload.fields([{
    name: 'attachments',
    maxCount: 20
}]), CommunicationCtrl.saveMessage);

module.exports = router;