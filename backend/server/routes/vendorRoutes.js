const express = require('express');
const router = express.Router();

const requireLogin = require('../middleware/requireLogin');
const { getUpcomingBazaars, applyToBazaar, applyForBooth, getMyAcceptedApplications, getAllMyApplications, cancelBazaarApplication, cancelBoothApplication, applyToLoyaltyProgram, getMyLoyaltyApplication, cancelLoyaltyParticipation } = require('../controllers/vendorController');
const vendorController = require('../controllers/vendorController');

const requireEventOffice = require('../middleware/requireEventOffice');

// For Event Office to see all vendors (for polls, etc.) - needs to be before requireLogin
router.get('/', requireEventOffice, vendorController.getAllVendors);

// All other vendor routes require a valid session (vendor or user)
router.use(requireLogin);

// GET /api/vendor/bazaars/upcoming
router.get('/bazaars/upcoming', getUpcomingBazaars);

// POST /api/vendor/bazaars/:id/apply
router.post('/bazaars/:id/apply', applyToBazaar);

// POST /api/vendor/booth/apply
router.post('/booth/apply', applyForBooth);

// GET /api/vendor/applications/accepted
router.get('/applications/accepted', getMyAcceptedApplications);

// GET /api/vendor/applications/all
router.get('/applications/all', getAllMyApplications);

// DELETE /api/vendor/applications/bazaar/:applicationId
router.delete('/applications/bazaar/:applicationId', cancelBazaarApplication);

// DELETE /api/vendor/applications/booth/:applicationId
router.delete('/applications/booth/:applicationId', cancelBoothApplication);

// POST /api/vendor/loyalty/apply
router.post('/loyalty/apply', applyToLoyaltyProgram);

// GET /api/vendor/loyalty/application
router.get('/loyalty/application', getMyLoyaltyApplication);

// DELETE /api/vendor/loyalty/cancel
router.delete('/loyalty/cancel', cancelLoyaltyParticipation);
module.exports = router;


