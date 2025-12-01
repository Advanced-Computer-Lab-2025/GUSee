const express = require('express');
const router = express.Router();
const { applyToLoyaltyProgram, cancelLoyaltyProgram, getAllLoyaltyPartners } = require('../controllers/loyaltyProgramController');
const requireVendor = require('../middleware/requireVendor');

// Loyalty program routes
router.post('/apply', requireVendor, applyToLoyaltyProgram);
router.post('/:loyaltyPartnerId/cancel', requireVendor, cancelLoyaltyProgram);
router.get('/partners', getAllLoyaltyPartners); // Public endpoint for all users

module.exports = router;

