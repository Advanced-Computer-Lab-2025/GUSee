const express = require('express');
const router = express.Router();
const { 
  applyForBooth, 
  getMyBoothApplications, 
  getAllBoothApplications,
  approveBoothApplication,
  rejectBoothApplication,
  cancelBoothApplication
} = require('../controllers/boothApplicationController');
const requireVendor = require('../middleware/requireVendor');
const requireEventOffice = require('../middleware/requireEventOffice');

// Apply for a booth in platform (Vendor only)
router.post('/apply', requireVendor, applyForBooth);

// Get vendor's booth applications (Vendor only)
router.get('/my-applications', requireVendor, getMyBoothApplications);

// Cancel vendor's booth application (Vendor only, if not paid)
router.post('/cancel/:applicationId', requireVendor, cancelBoothApplication);

// Get all booth applications (Event Office/Admin) - all statuses
router.get('/all', requireEventOffice, getAllBoothApplications);

// Approve/reject booth applications (Event Office/Admin)
router.post('/:applicationId/approve', requireEventOffice, approveBoothApplication);
router.post('/:applicationId/reject', requireEventOffice, rejectBoothApplication);

module.exports = router;

