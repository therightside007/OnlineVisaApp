const express = require('express')
const router = express.Router()
const GlobalBaggagePricesCtrl = require('../../controllers/crms/GlobalBaggagePriceController')

router.get('/', GlobalBaggagePricesCtrl.fetch)
router.get('/:id', GlobalBaggagePricesCtrl.fetchById)
router.post('/', GlobalBaggagePricesCtrl.create)
router.put('/:id', GlobalBaggagePricesCtrl.update)
router.delete('/:id', GlobalBaggagePricesCtrl.remove)

module.exports = router