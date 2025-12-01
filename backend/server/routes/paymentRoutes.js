const express = require('express');
const router = express.Router();
const {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus,
  getWalletInfo,
  createWalletTopUpIntent,
  confirmWalletTopUp
} = require('../controllers/paymentController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// All routes require authentication (students, staff, TA, professors)
router.post('/stripe/create-intent', requireRegistrationAuth, createStripePaymentIntent);
router.post('/stripe/confirm', requireRegistrationAuth, confirmStripePayment);
router.post('/wallet', requireRegistrationAuth, payWithWallet);
router.get('/status/:registrationId', requireRegistrationAuth, getPaymentStatus);
router.get('/wallet/info', requireRegistrationAuth, getWalletInfo);
router.post('/wallet/topup/create-intent', requireRegistrationAuth, createWalletTopUpIntent);
router.post('/wallet/topup/confirm', requireRegistrationAuth, confirmWalletTopUp);

module.exports = router;

