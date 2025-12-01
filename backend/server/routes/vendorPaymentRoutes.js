const express = require('express');
const router = express.Router();
const {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus,
  getVendorWalletInfo,
  createVendorWalletTopUpIntent,
  confirmVendorWalletTopUp
} = require('../controllers/vendorPaymentController');
const requireVendor = require('../middleware/requireVendor');

// Vendor payment routes
router.post('/stripe/create-payment-intent', requireVendor, createStripePaymentIntent);
router.post('/stripe/confirm-payment/:paymentId', requireVendor, confirmStripePayment);
router.post('/wallet/pay', requireVendor, payWithWallet);
router.get('/status/:applicationId', requireVendor, getPaymentStatus);
router.get('/wallet/info', requireVendor, getVendorWalletInfo);
router.post('/wallet/topup/create-intent', requireVendor, createVendorWalletTopUpIntent);
router.post('/wallet/topup/confirm', requireVendor, confirmVendorWalletTopUp);

module.exports = router;

