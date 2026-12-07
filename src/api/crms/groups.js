const express = require('express')
const router = express.Router()
const GroupCtrl = require('../../controllers/crms/GroupController')

router.post('/', GroupCtrl.create)
router.get('/', GroupCtrl.fetch)
router.get('/:id', GroupCtrl.fetchById)
router.put('/:id', GroupCtrl.update)
router.delete('/:id', GroupCtrl.remove)

module.exports = router;