const express = require('express');
const router = express.Router();
const {
  createLoyaltyPartner,
  getAllLoyaltyPartners,
  getLoyaltyPartnerById,
  updateLoyaltyPartner,
  deleteLoyaltyPartner
} = require('../controllers/loyaltyPartnerController');
const requireAdmin = require('../middleware/requireAdmin');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireAuth = require('../middleware/requireAuth');

// Public route - anyone authenticated can view partners
router.get('/', requireAuth, getAllLoyaltyPartners);
router.get('/:partnerId', requireAuth, getLoyaltyPartnerById);

// Admin/Event Office only routes
router.post('/create', requireEventOffice, createLoyaltyPartner);
router.put('/:partnerId', requireEventOffice, updateLoyaltyPartner);
router.delete('/:partnerId', requireAdmin, deleteLoyaltyPartner);

module.exports = router;

