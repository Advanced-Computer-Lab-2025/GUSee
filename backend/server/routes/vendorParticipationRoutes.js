const express = require('express');
const router = express.Router();
const { getMyUpcomingParticipations, getMyRequests, getAllMyApplications } = require('../controllers/vendorParticipationController');
const requireVendor = require('../middleware/requireVendor');

// Get vendor's upcoming participations (approved bazaars and booths only)
router.get('/upcoming', requireVendor, getMyUpcomingParticipations);

// Get vendor's requests (pending/rejected bazaars and booths)
router.get('/requests', requireVendor, getMyRequests);

// Get vendor's all applications (bazaars and booths - all statuses)
router.get('/all-applications', requireVendor, getAllMyApplications);

module.exports = router;

