const express = require('express');
const router = express.Router();
const { exportEventRegistrations } = require('../controllers/exportController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Export routes - Event Office only
router.get('/events/:eventType/:eventId/registrations', requireEventOffice, exportEventRegistrations);

module.exports = router;

