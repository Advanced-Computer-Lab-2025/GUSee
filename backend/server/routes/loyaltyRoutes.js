const express = require('express');
const router = express.Router();
const loyaltyController = require('../controllers/loyaltyController');
const requireLogin = require('../middleware/requireLogin');
const requireEventOffice = require('../middleware/requireEventOffice');

// Public routes (require login)
router.get('/partners', requireLogin, loyaltyController.getAllLoyaltyPartners);
router.get('/partners/:partnerId', requireLogin, loyaltyController.getLoyaltyPartnerById);
router.get('/partners/category/all', requireLogin, loyaltyController.getLoyaltyPartnersByCategory);

// Admin/Event Office routes
router.post('/partners', requireLogin, requireEventOffice, loyaltyController.createLoyaltyPartner);
router.put('/partners/:partnerId', requireLogin, requireEventOffice, loyaltyController.updateLoyaltyPartner);
router.delete('/partners/:partnerId', requireLogin, requireEventOffice, loyaltyController.deleteLoyaltyPartner);
router.patch('/partners/:partnerId/toggle-status', requireLogin, requireEventOffice, loyaltyController.togglePartnerStatus);

module.exports = router;
