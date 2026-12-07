const express = require('express')
const router = express.Router()
const AnalyticsCtrl = require('../../controllers/crms/AnalyticsController')

router.get('/agent', AnalyticsCtrl.getAnalyticsByAgent);
router.get('/staff', AnalyticsCtrl.getAnalyticsByStaff);

module.exports = router;