const express = require('express');
const router = express.Router();
const { 
  applyToBazaar, 
  getMyApplications, 
  approveApplication, 
  rejectApplication, 
  getPendingApplications,
  getAllBazaarApplications,
  cancelBazaarApplication
} = require('../controllers/bazaarApplicationController');
const requireVendor = require('../middleware/requireVendor');
const requireEventOffice = require('../middleware/requireEventOffice');

// Vendor routes for bazaar applications
router.post('/bazaars/:bazaarId/apply', requireVendor, applyToBazaar);
router.get('/my-applications', requireVendor, getMyApplications);
router.post('/cancel/:applicationId', requireVendor, cancelBazaarApplication);

// Event Office routes for managing applications
router.get('/pending', requireEventOffice, getPendingApplications);
router.get('/all', requireEventOffice, getAllBazaarApplications); // Get all applications (all statuses)
router.post('/:applicationId/approve', requireEventOffice, approveApplication);
router.post('/:applicationId/reject', requireEventOffice, rejectApplication);

module.exports = router;

