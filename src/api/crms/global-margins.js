const express = require('express')
const router = express.Router()
const GlobalMarginsCtrl = require('../../controllers/crms/GlobalMarginController')

router.get('/', GlobalMarginsCtrl.fetch)
router.get('/:id', GlobalMarginsCtrl.fetchById)
router.post('/', GlobalMarginsCtrl.create)
router.put('/:id', GlobalMarginsCtrl.update)
router.delete('/:id', GlobalMarginsCtrl.remove)

module.exports = router