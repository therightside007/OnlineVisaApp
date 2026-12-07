const express = require("express");
const path = require("path");
const router = express.Router();
const multer = require("multer");
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    let filename = "";
    if (file.fieldname == "passportPhoto[]") {
      filename = "passport-photo";
    } else if (file.fieldname == "personalPhoto[]") {
      filename = "personal-photo";
    } else if (file.fieldname == "residentialPermit[]") {
      filename = "residential-permit";
    } else if (file.fieldname == "extendedPassportSticker[]") {
      filename = "extended-passport-sticker";
    }
    cb(null, filename + "-" + Date.now() + path.extname(file.originalname));
  },
});
const storage1 = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/photos/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 },
});
const upload1 = multer({
  storage: storage1,
  limits: { fileSize: 50 * 1024 * 1024 },
});
const VisaCtrl = require("../controllers/VisaController");

router.get("/init", VisaCtrl.init);
router.get("/visa-types", VisaCtrl.getVisaTypes);
router.get("/visa-prices", VisaCtrl.getVisaPrices);
router.get("/agent-visa-prices", VisaCtrl.getAgentVisaPrices);
router.get("/travel-types", VisaCtrl.getTravelTypes);
router.post(
  "/",
  upload.fields([
    {
      name: "passportPhoto[]",
      maxCount: 10,
    },
    {
      name: "personalPhoto[]",
      maxCount: 10,
    },
    {
      name: "residentialPermit[]",
      maxCount: 10,
    },
    {
      name: "extendedPassportSticker[]",
      maxCount: 10,
    },
  ]),
  VisaCtrl.create
);
router.post("/extract-info", upload1.single("photo"), VisaCtrl.extractData);
router.get(
  "/promocode-by-referralcode/:code",
  VisaCtrl.fetchPromocodeByReferralCode
);
router.post("/valid-promocode", VisaCtrl.validPromoCode);
router.post("/apply-promocode", VisaCtrl.applyPromoCode);
router.post("/order", VisaCtrl.order);
router.post("/cancel", VisaCtrl.cancel);
router.get("/applications/:id", VisaCtrl.getApplication);
router.get("/get-currency", VisaCtrl.getCurrency);
router.get("/get-payment-info/:id", VisaCtrl.getPaymentInfo);
router.post(
  "/:id",
  upload.fields([
    {
      name: "passportPhoto[]",
      maxCount: 10,
    },
    {
      name: "personalPhoto[]",
      maxCount: 10,
    },
    {
      name: "residentialPermit[]",
      maxCount: 10,
    },
    {
      name: "extendedPassportSticker[]",
      maxCount: 10,
    },
  ]),
  VisaCtrl.update
);
router.get("/track", VisaCtrl.trackApplication);
module.exports = router;
