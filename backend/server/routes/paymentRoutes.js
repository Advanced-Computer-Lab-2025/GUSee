const express = require('express');
const router = express.Router();
const {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus
} = require('../controllers/paymentController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// All routes require authentication (students, staff, TA, professors)
router.post('/stripe/create-intent', requireRegistrationAuth, createStripePaymentIntent);
router.post('/stripe/confirm', requireRegistrationAuth, confirmStripePayment);
router.post('/wallet', requireRegistrationAuth, payWithWallet);
router.get('/status/:registrationId', requireRegistrationAuth, getPaymentStatus);

module.exports = router;

