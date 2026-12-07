const express = require("express");
const router = express.Router();
const ContactCtrl = require("../../controllers/crms/ContactController");

router.get("/", ContactCtrl.fetch);
router.get("/:id", ContactCtrl.fetchById);
router.delete("/:id", ContactCtrl.remove);
router.get('/read/:id', ContactCtrl.setRead);

module.exports = router;