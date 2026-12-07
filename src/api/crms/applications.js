const express = require("express");
const path = require("path");
const router = express.Router();
const multer = require("multer");
const applicationStorage = multer.diskStorage({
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
const attachesStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === "attaches[]") {
      cb(null, "uploads/attachments/");
    } else if (file.fieldname === "documents[]") {
      cb(null, "uploads/documents/");
    }
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const applicationUpload = multer({
  storage: applicationStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
});
const attachesUpload = multer({
  storage: attachesStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
});
const applicationExchangeRatesAPI = require("./applications/exchange-rates");
const ApplicationCtrl = require("../../controllers/crms/ApplicationController");

router.get("/", ApplicationCtrl.fetch);
router.get("/global-search", ApplicationCtrl.globalSearch);
router.get("/init", ApplicationCtrl.init);
router.get("/get-by-status", ApplicationCtrl.fetchByStatus);
router.get(
  "/check-additional-documents",
  ApplicationCtrl.checkAdditionalDocuments
);
router.get("/get-deleted-applications", ApplicationCtrl.getDeletedApplications);
router.use("/exchange-rates", applicationExchangeRatesAPI);
router.get("/:id", ApplicationCtrl.fetchById);
router.get("/download-attachments/:id", ApplicationCtrl.downloadAttachments);
router.get("/check-resolve/:id", ApplicationCtrl.checkResolve);
router.get("/cancel/:id", ApplicationCtrl.cancel);
router.post(
  "/",
  applicationUpload.fields([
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
  ApplicationCtrl.create
);
router.post(
  "/global",
  applicationUpload.fields([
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
  ApplicationCtrl.globalCreate
);
router.post("/cancelling", ApplicationCtrl.cancelling);
router.post("/cancel", ApplicationCtrl.cancelGlobalApplication);
router.post("/check-available-cancel", ApplicationCtrl.checkAvailableCancel);
router.post("/process", ApplicationCtrl._process);
router.post("/search", ApplicationCtrl.search);
router.post("/confirm", ApplicationCtrl.confirm);
router.post("/delete", ApplicationCtrl.remove);
router.post("/undelete", ApplicationCtrl.unremove);
router.post("/contact", ApplicationCtrl.contact);
router.post("/send-email", ApplicationCtrl.sendEmail);
router.post("/schedule-email", ApplicationCtrl.scheduleEmail);
router.post("/send-sms", ApplicationCtrl.sendSMS);
router.post("/schedule-sms", ApplicationCtrl.scheduleSMS);
router.post("/cancel/set-read", ApplicationCtrl.setRead);
router.post("/global-contact", ApplicationCtrl.globalContact);
router.put("/assign", ApplicationCtrl.setAssign);
router.put("/archive", ApplicationCtrl.setArchive);
router.put("/send-back", ApplicationCtrl.sendBack);
router.put("/contact/:id", ApplicationCtrl.updateContactInfo);
router.put(
  "/:id",
  attachesUpload.fields([
    {
      name: "attaches[]",
      maxCount: 10,
    },
    {
      name: "documents[]",
      maxCount: 10,
    },
  ]),
  ApplicationCtrl.update
);

module.exports = router;
