const express = require('express');
const router = express.Router();
const { 
  applyToLoyaltyProgram, 
  cancelLoyaltyProgram, 
  getAllLoyaltyPartners, 
  getMyLoyaltyProgram,
  getPendingLoyaltyPartners,
  getAllLoyaltyPartnersForAdmin,
  approveLoyaltyPartner,
  rejectLoyaltyPartner
} = require('../controllers/loyaltyProgramController');
const requireVendor = require('../middleware/requireVendor');
const requireAuth = require('../middleware/requireAuth');
const requireEventOffice = require('../middleware/requireEventOffice');

// Middleware to allow all authenticated users except vendors
const requireNonVendor = (req, res, next) => {
  if (req.user && req.user.role === 'vendor') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Vendors cannot view the loyalty partners list.'
    });
  }
  next();
};

// Vendor routes
router.post('/apply', requireVendor, applyToLoyaltyProgram);
router.get('/my', requireVendor, getMyLoyaltyProgram);
router.post('/:loyaltyPartnerId/cancel', requireVendor, cancelLoyaltyProgram);

// Public routes (all authenticated users except vendors)
router.get('/partners', requireAuth, requireNonVendor, getAllLoyaltyPartners);

// Event Office/Admin routes
router.get('/admin/all', requireEventOffice, getAllLoyaltyPartnersForAdmin);
router.get('/admin/pending', requireEventOffice, getPendingLoyaltyPartners);
router.post('/admin/:loyaltyPartnerId/approve', requireEventOffice, approveLoyaltyPartner);
router.post('/admin/:loyaltyPartnerId/reject', requireEventOffice, rejectLoyaltyPartner);

module.exports = router;

