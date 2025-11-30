const express = require('express');
const router = express.Router();
const { createBazaar, createTrip, createConference, getUpcomingBazaars, deleteBazaar, deleteTrip, deleteConference, updateBazaar, updateTrip, updateConference } = require('../controllers/bazaarController');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireVendor = require('../middleware/requireVendor');

// Event Office routes for event management
router.post('/bazaars/create', requireEventOffice, createBazaar);
router.post('/trips/create', requireEventOffice, createTrip);
router.post('/conferences/create', requireEventOffice, createConference);

// Update routes (Event Office or Admin - requireEventOffice already allows admin)
router.put('/bazaars/:bazaarId', requireEventOffice, updateBazaar);
router.put('/trips/:tripId', requireEventOffice, updateTrip);
router.put('/conferences/:conferenceId', requireEventOffice, updateConference);

// Delete routes (Event Office or Admin - requireEventOffice already allows admin)
router.delete('/bazaars/:bazaarId', requireEventOffice, deleteBazaar);
router.delete('/trips/:tripId', requireEventOffice, deleteTrip);
router.delete('/conferences/:conferenceId', requireEventOffice, deleteConference);

// Vendor routes
router.get('/bazaars/upcoming', requireVendor, getUpcomingBazaars);

module.exports = router;

