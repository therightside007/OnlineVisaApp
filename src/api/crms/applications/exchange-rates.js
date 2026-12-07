const express = require('express');
const router = express.Router();
const ExchangeRateCtrl = require('../../../controllers/crms/applications/ExchangeRateCtrl');

router.get("/", ExchangeRateCtrl.fetch)
router.get("/:id", ExchangeRateCtrl.fetchById);
router.put("/", ExchangeRateCtrl.updateAutoRate);
router.post("/", ExchangeRateCtrl.create);
router.put("/:id", ExchangeRateCtrl.update);
router.delete("/:id", ExchangeRateCtrl.remove);

module.exports = router;