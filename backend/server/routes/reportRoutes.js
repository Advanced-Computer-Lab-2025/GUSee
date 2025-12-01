const express = require('express');
const router = express.Router();
const { getAttendeesReport } = require('../controllers/reportController');
const { getSalesReport } = require('../controllers/salesReportController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Report routes - Event Office and Admin
router.get('/attendees', requireEventOffice, getAttendeesReport);
router.get('/sales', requireEventOffice, getSalesReport);

module.exports = router;

