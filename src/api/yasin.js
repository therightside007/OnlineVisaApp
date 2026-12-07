const express = require("express");
const router = express.Router();
const YasinCtrl = require("../controllers/YasinController");

router.post("/login", YasinCtrl.login);
router.post("/search", YasinCtrl.search);
router.post('/check-selected-flights', YasinCtrl.checkSelectedFlights)
router.post('/payment-info', YasinCtrl.fetchPaymentInfo);

module.exports = router;
