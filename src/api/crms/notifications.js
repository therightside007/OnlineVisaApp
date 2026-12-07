const express = require('express');
const router = express.Router();
const NotificationCtrl = require('../../controllers/crms/NotificationController');

router.get('/', NotificationCtrl.fetch);
router.put('/:id', NotificationCtrl.update);
router.put('/:id/read-all', NotificationCtrl.setReadAll);

module.exports = router;