const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const CommunicationCtrl = require('../../controllers/crms/GlobalCommunicationController');
const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        cb(null, 'uploads/message_file')
    },
    filename: function(req, file, cb) {
        cb(null, 'message_' + Date.now() + path.extname(file.originalname))
    }
});

const upload = multer({ storage });

router.get('/contacts', CommunicationCtrl.getContacts);
router.get('/contacts/:id', CommunicationCtrl.getContactById);
router.get('/get-pending-communications', CommunicationCtrl.getPendingCommunications);
router.get('/messages', CommunicationCtrl.getMessages);
router.post('/messages', upload.fields([{
    name: 'attachments',
    maxCount: 20
}]), CommunicationCtrl.saveMessage);
router.post('/read-all', CommunicationCtrl.readAllMessages);
router.get('/end-chat', CommunicationCtrl.endChat);

module.exports = router;