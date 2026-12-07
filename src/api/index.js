const express = require("express");

const Setting = require("../models/Setting");
const agent = require("./agent");
const visa = require("./visa");
const payment = require("./payment");
const contact = require("./contact");
const communication = require("./communication");
const generalInvoice = require("./general-invoice");
const onlinePayment = require("./online-payment");
const adminOnlinePayment = require("./admin-online-payment");
const flight = require("./flight");
const yasin = require("./yasin");
const crms = require("./crms");
const bcrypt = require("bcrypt");
const router = express.Router();

router.use("/agent", agent);
router.use("/visa", visa);
router.use("/general-invoice", generalInvoice);
router.use("/payment", payment);
router.use("/online-payment", onlinePayment);
router.use("/admin-online-payment", adminOnlinePayment);
router.use("/contact", contact);
router.use("/communication", communication);
router.use("/flight", flight);
router.use("/yasin", yasin);
router.get("/fetch-visible-header", async (req, res) => {
  const setting = await Setting.findOne();
  return res.json(setting.VISIBLE_HEADER_FOOTER);
});
router.use("/crms", crms);
router.get("/get-pwd", function (req, res) {
  let salt = bcrypt.genSaltSync(10);
  let password = bcrypt.hashSync("admin123!@#", salt);
  res.json(password);
});

module.exports = router;
