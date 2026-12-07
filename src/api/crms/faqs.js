const express = require("express");
const router = express.Router();
const FaqCtrl = require("../../controllers/crms/FaqController");

router.get("/", FaqCtrl.fetch);
router.get("/:id", FaqCtrl.fetchById);
router.post("/", FaqCtrl.create);
router.put("/:id", FaqCtrl.update);
router.delete("/:id", FaqCtrl.remove);

module.exports = router;