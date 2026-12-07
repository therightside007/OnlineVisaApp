const express = require('express')
const router = express.Router()
const MarginsCtrl = require('../../controllers/crms/MarginController')

router.get('/', MarginsCtrl.fetch)
router.get('/:id', MarginsCtrl.fetchById)
router.post('/', MarginsCtrl.create)
router.put('/:id', MarginsCtrl.update)
router.delete('/:id', MarginsCtrl.remove)

module.exports = router