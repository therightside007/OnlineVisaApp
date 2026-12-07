const express = require('express');
const router = express.Router();
const StripeAccountCtrl = require('../../controllers/crms/StripeAccountController');

router.post("/", StripeAccountCtrl.create);
router.get("/", StripeAccountCtrl.fetch);
router.get("/:id", StripeAccountCtrl.fetchById);
router.put("/:id", StripeAccountCtrl.update);
router.delete("/:id", StripeAccountCtrl.remove);

module.exports = router;