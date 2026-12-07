const express = require("express");
const router = express.Router();
const AgentVisaPriceCtrl = require("../../controllers/crms/AgentVisaPriceController");

router.post("/", AgentVisaPriceCtrl.create);
router.post('/duplicate', AgentVisaPriceCtrl.duplicate);
router.post('/addition', AgentVisaPriceCtrl.addition);
router.get("/", AgentVisaPriceCtrl.fetch);
router.get("/:id", AgentVisaPriceCtrl.fetchById);
router.put("/:id", AgentVisaPriceCtrl.update);
router.put("/:id/status", AgentVisaPriceCtrl.updateStatus);
router.delete("/:id", AgentVisaPriceCtrl.remove);

module.exports = router;