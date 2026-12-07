const express = require("express");
const router = express.Router();
const CountryCtrl = require("../../controllers/crms/CountryController");

router.get("/", CountryCtrl.fetch);
router.get("/:id", CountryCtrl.fetchById);
router.post("/", CountryCtrl.create);
router.put("/:id", CountryCtrl.update);
router.put("/:id/status", CountryCtrl.updateStatus);
router.delete("/:id", CountryCtrl.remove);

module.exports = router;