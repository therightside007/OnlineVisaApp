const express = require('express')
const router = express.Router()
const path = require('path')
const multer = require('multer')
const IranAirStaffCtrl = require('../../controllers/crms/IranAirStaffController');
const FlightCtrl = require('../../controllers/crms/FlightController')
const BaggageWeightCtrl = require('../../controllers/crms/BaggageWeightController')
const YasinCtrl = require('../../controllers/crms/YasinController')
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/message_file')
  },
  filename: function (req, file, cb) {
    cb(null, 'message_' + Date.now() + path.extname(file.originalname))
  }
})
const upload = multer({ storage })

const ticketStorage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, 'uploads/pdfs')
  },
  filename: function(req, file, cb) {
    cb(null, 'yasin_ticket_' + Date.now() + path.extname(file.originalname))
  }
})

const ticketUpload = multer({ storage: ticketStorage })

const iranAirStorage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, 'uploads/pdfs')
  },
  filename: function(req, file, cb) {
    cb(null, 'iranair_ticket_' + Date.now() + path.extname(file.originalname))
  }
});
const iranAirUpload = multer({ storage: iranAirStorage });

router.get('/baggage-weights', BaggageWeightCtrl.fetch)
router.get('/baggage-weights/:id', BaggageWeightCtrl.fetchById)
router.post('/baggage-weights', BaggageWeightCtrl.create)
router.put('/baggage-weights/:id', BaggageWeightCtrl.update)
router.delete('/baggage-weights/:id', BaggageWeightCtrl.remove)
router.get('/destinations', FlightCtrl.fetchDestinations)
router.get('/destinations-by-type', FlightCtrl.fetchDestinationsByType)
router.post('/destinations', FlightCtrl.createDestination)
router.put('/destinations/:id', FlightCtrl.updateDestination)
router.delete('/destinations/:id', FlightCtrl.removeDestination)
router.get('/airlines', FlightCtrl.fetchAirlines)
router.get('/airlines-by-type', FlightCtrl.fetchAirlinesByType)
router.post('/airlines', FlightCtrl.createAirline)
router.put('/airlines/:id', FlightCtrl.updateAirline)
router.delete('/airlines/:id', FlightCtrl.removeAirline)
router.post('/order', FlightCtrl.order)
router.post(
  '/passports',
  upload.fields([
    {
      name: 'attachments',
      maxCount: 20
    }
  ]),
  FlightCtrl.passports
)
router.get('/staffs', IranAirStaffCtrl.fetch);
router.post('/staffs', IranAirStaffCtrl.create);
router.get('/staffs/:id', IranAirStaffCtrl.fetchById);
router.put('/staffs/:id', IranAirStaffCtrl.update);
router.delete('/staffs/:id', IranAirStaffCtrl.remove);
router.get('/receipts', FlightCtrl.fetchReceipts)
router.get('/exchange-rates', FlightCtrl.fetchExchangeRates)
router.get('/exchange-rates/:id', FlightCtrl.fetchExchangeRate)
router.post('/exchange-rates', FlightCtrl.createExchangeRate)
router.put('/exchange-rates', FlightCtrl.updateAutoExchangeRate);
router.put('/exchange-rates/:id', FlightCtrl.updateExchangeRate)
router.delete('/exchange-rates/:id', FlightCtrl.removeExchangeRate)
router.post('/terms-conditions', )
router.get('/credential', FlightCtrl.fetchCredential)
router.post('/credential', FlightCtrl.updateCredential)
router.get('/cancellation-fees', FlightCtrl.fetchCancellationFees)
router.post('/cancellation-fees', FlightCtrl.createCancellationFee)
router.put('/cancellation-fees/:id', FlightCtrl.updateCancellationFee);
router.delete('/cancellation-fees/:id', FlightCtrl.removeCancellationFee);
router.get('/bookings', FlightCtrl.fetchBookings)
router.get('/bookings/get-by-staff', FlightCtrl.fetchBookingsForStaff);
router.get('/bookings/get-by-flightno', FlightCtrl.fetchAllBookingsByFlightNo);
router.get('/bookings/:id', FlightCtrl.fetchBookingById)
router.post('/global-search', FlightCtrl.globalSearch);
router.post('/agent-search', FlightCtrl.agentSearch);
router.put('/bookings/:id/delay', FlightCtrl.delayBooking);
router.put('/bookings/:id/cancel', FlightCtrl.cancelBooking);
router.put('/bookings/:id/agent-cancel', FlightCtrl.agentCancelBooking);
router.put('/bookings/:id/refund', FlightCtrl.refundBooking);
router.put('/bookings/:id/ticket', iranAirUpload.single('ticket'),  FlightCtrl.updateTicket);
router.post('/bookings/:id/send-delay-email', FlightCtrl.sendDelayEmail);
router.post('/bookings/:id/send-delay-sms', FlightCtrl.sendDelaySMS);
router.post('/bookings/:id/send-cancel-email', FlightCtrl.sendCancelEmail);
router.post('/bookings/:id/send-cancel-sms', FlightCtrl.sendCancelSMS);
router.post('/send-email', FlightCtrl.sendEmail)
router.post('/send-sms', FlightCtrl.sendSMS)
router.post('/move-archive', FlightCtrl.moveArchive)
router.post('/move-unarchive', FlightCtrl.moveUnarchive)
router.post('/terms-conditions', FlightCtrl.updateTermsConditions)
router.get('/terms-conditions', FlightCtrl.fetchTermsConditions)
router.get('/yasin/exchange-rates', YasinCtrl.fetchExchangeRates);
router.get('/yasin/exchange-rates/:id', YasinCtrl.fetchExchangeRate);
router.get('/yasin/exchange-rates/rate-by-currency/:currency', YasinCtrl.fetchExchangeRateByCurrency);
router.post('/yasin/exchange-rates', YasinCtrl.createExchangeRate);
router.put('/yasin/exchange-rates', YasinCtrl.updateAutoExchangeRate);
router.put('/yasin/exchange-rates/:id', YasinCtrl.updateExchangeRate);
router.delete('/yasin/exchange-rates/:id', YasinCtrl.removeExchangeRate)
router.get('/yasin/margins', YasinCtrl.fetchMargins);
router.get('/yasin/margins/:id', YasinCtrl.fetchMargin);
router.get('/yasin/margins/margin-by-currency/:currency/:cabinType', YasinCtrl.fetchMarginByCurrency);
router.post('/yasin/margins', YasinCtrl.createMargin);
router.put('/yasin/margins/:id', YasinCtrl.updateMargin);
router.delete('/yasin/margins/:id', YasinCtrl.removeMargin);
router.get('/yasin/bookings', YasinCtrl.fetchBookings)
router.get('/yasin/bookings/:id', YasinCtrl.fetchBooking)
router.post('/yasin/bookings/:id/send-email', YasinCtrl.sendBookingEmail)
router.post('/yasin/bookings/:id/send-sms', YasinCtrl.sendBookingSms)
router.put('/yasin/bookings/:id', YasinCtrl.updateBooking)
router.put('/yasin/bookings/:id/attach-tickets', ticketUpload.array('tickets', 10), YasinCtrl.attachTicketToBooking);
router.put('/yasin/bookings/:id/cancel', YasinCtrl.cancelBooking)
router.delete('/yasin/bookings/:id', YasinCtrl.removeBooking)
router.get('/yasin/auto-assignments', YasinCtrl.fetchAutoAssignments)
router.get('/yasin/auto-assignments/auto-assign-status', YasinCtrl.fetchAutoAssignStatus)
router.get('/yasin/auto-assignments/:id', YasinCtrl.fetchAutoAssignment)
router.post('/yasin/auto-assignments', YasinCtrl.createAutoAssignment)
router.put("/yasin/auto-assignments/auto-assign-status", YasinCtrl.updateAutoAssignStatus)
router.put('/yasin/auto-assignments/:id', YasinCtrl.updateAutoAssignment)
router.delete('/yasin/auto-assignments/:id', YasinCtrl.removeAutoAssignment)
router.get('/yasin/credential', YasinCtrl.fetchCredential)
router.post('/yasin/credential', YasinCtrl.updateCredential)

module.exports = router
