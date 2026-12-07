const express = require("express");
const router = express.Router();
const CurrencyCtrl = require("../../controllers/crms/CurrencyController");

router.get("/", CurrencyCtrl.fetch);
router.get("/:id", CurrencyCtrl.fetchById);
router.post("/", CurrencyCtrl.create);
router.put("/:id", CurrencyCtrl.update);
router.delete("/:id", CurrencyCtrl.remove);

module.exports = router;