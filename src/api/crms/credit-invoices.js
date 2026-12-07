const express = require('express');
const router = express.Router();
const CreditInvoiceCtrl = require("../../controllers/crms/CreditInvoiceController");

router.get("/", CreditInvoiceCtrl.fetch);
router.get("/:id", CreditInvoiceCtrl.fetchById);
router.post("/", CreditInvoiceCtrl.create);
router.put("/:id", CreditInvoiceCtrl.update);
router.delete("/:id", CreditInvoiceCtrl.remove);

module.exports = router;