const express = require('express');
const router = express.Router();
const { getAllCourts, bookCourt } = require('../controllers/courtController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// Get all courts with availability (accessible to Student, Staff, Events Office, TA, Professor)
router.get('/all', requireRegistrationAuth, getAllCourts);

// Book a court (Student only)
router.post('/book', requireRegistrationAuth, bookCourt);

module.exports = router;

