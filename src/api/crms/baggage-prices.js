const express = require('express')
const router = express.Router()
const BaggagePricesCtrl = require('../../controllers/crms/BaggagePriceController')

router.get('/', BaggagePricesCtrl.fetch)
router.get('/:id', BaggagePricesCtrl.fetchById)
router.post('/', BaggagePricesCtrl.create)
router.put('/:id', BaggagePricesCtrl.update)
router.delete('/:id', BaggagePricesCtrl.remove)

module.exports = router