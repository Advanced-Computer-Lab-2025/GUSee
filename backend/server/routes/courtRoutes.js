const express = require('express');
const router = express.Router();
const courtController = require('../controllers/courtController');

// ALL routes are public for now - no authentication
router.get('/courts', courtController.getCourts);
router.get('/availability', courtController.getCourtAvailability);
router.post('/reservations', courtController.makeReservation);
router.get('/reservations/my', courtController.getUserReservations);
router.delete('/reservations/:reservationId', courtController.cancelReservation);

module.exports = router;