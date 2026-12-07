const cron = require('node-cron');
const {cancelUnpaidIranAirBooking} = require('../services/schedule');

let cronJob;

function updateCronPeriod(remainTime) {

    cronJob = cron.schedule('0 * * * *', () => {
        // console.log('========= Running deleting unpaid yasin booking every 1 hours =========')
        console.log("start cancel unpaid iranair booking");
        cancelUnpaidIranAirBooking(remainTime);
    })

}

module.exports = {
    updateCronPeriod,
};