const express = require("express");
const morgan = require("morgan");
const helmet = require("helmet");
const bcrypt = require("bcrypt");
const cors = require("cors");
const bodyParser = require("body-parser");
const cron = require("node-cron");
const {
  dbSchedule,
  assetSchedule,
  emailSchedule,
  smsSchedule,
  unPaidAppSchedule,
  deleteEndedCommunicationSchedule,
  cancelUnpaidYasinBooking,
} = require("./services/schedule");

require("dotenv").config();

const middlewares = require("./middlewares");
const api = require("./api");
const { connect, seedDB } = require("./services/database");
const CronController = require("./controllers/CronController");

const app = express();
//cron.schedule('0 0 */6 * * *', () => {
//  console.log('================ Running a db backup every 6 hours ================');
//  dbSchedule();
//});

//cron.schedule('0 0 */12 * * *', () => {
//  console.log('============== Running a asset backup every 12 hours ===============')
//  assetSchedule();
//});

cron.schedule("0 0 */1 * * *", () => {
  // console.log('================ Running email and sms every 1 hour ================');
  emailSchedule();
  smsSchedule();
});

// cron.schedule('0 0 0 * * *', () => {
//     // console.log('========= Running delete for unpaid application every 1 day =========');
//     unPaidAppSchedule();
// })

cron.schedule("0 0 0 * * *", () => {
  // console.log('==== Running delete ended global communication history after 30 days ====');
  deleteEndedCommunicationSchedule();
});

cron.schedule("0 */30 * * * *", () => {
  // console.log('========= Running deleting unpaid yasin booking every 12 hours =========')
  cancelUnpaidYasinBooking();
});

CronController.updateCronPeriod(2);

app.set("view engine", "ejs");
app.use(morgan("dev"));
app.use(cors());
app.use(
  express.json({
    limit: "50mb",
  })
);
app.use(bodyParser.json({ limit: "50mb" }));
app.use(
  bodyParser.urlencoded({
    limit: "50mb",
    extended: true,
  })
);
app.use("/uploads", express.static("uploads"));
app.use(express.static(__dirname + "/views"));
connect("mongodb://127.0.0.1:27017");
seedDB();
app.use("/api/v1", api);

app.use(middlewares.notFound);
app.use(middlewares.errorHandler);

module.exports = app;
