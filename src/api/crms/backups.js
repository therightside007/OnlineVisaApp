const express = require('express')
const router = express.Router();
const DbBackupCtrl = require('../../controllers/crms/DbBackupController');
const AssetBackupCtrl = require('../../controllers/crms/AssetBackupController');

router.get('/db/fetch', DbBackupCtrl.fetch);
router.post('/db', DbBackupCtrl.backup);
router.post('/download/db', DbBackupCtrl.download);
router.delete('/db/:file', DbBackupCtrl.remove)
router.get('/asset/fetch', AssetBackupCtrl.fetch);
router.post('/asset', AssetBackupCtrl.backup);
router.post('/download/asset', AssetBackupCtrl.download);
router.delete('/asset/:asset', AssetBackupCtrl.remove);
module.exports = router;