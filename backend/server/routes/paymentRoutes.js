const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const requireLogin = require('../middleware/requireLogin');
const requireAdmin = require('../middleware/requireAdmin');

// All routes require authentication
router.use(requireLogin);

// Create payment intent for Stripe
router.post('/create-intent', paymentController.createPaymentIntent);

// Process payment (wallet or card)
router.post('/process', paymentController.processPayment);

// Get wallet balance
router.get('/wallet/balance', paymentController.getWalletBalance);

// Top up wallet with Stripe (user self-service)
router.post('/wallet/topup', paymentController.topUpWallet);

// Add funds to wallet (admin only or for testing)
router.post('/wallet/add-funds', requireAdmin, paymentController.addFundsToWallet);

// Get payment history
router.get('/history', paymentController.getPaymentHistory);

// Get payment details
router.get('/:paymentId', paymentController.getPaymentDetails);

// Check if event requires payment
router.get('/check/:eventType/:eventId', paymentController.checkPaymentRequired);

// Vendor participation fee payment endpoints
router.post('/vendor/create-intent', paymentController.createVendorPaymentIntent);
router.post('/vendor/process', paymentController.processVendorPayment);

// Get wallet balance via payment routes (alternative endpoint)
router.get('/wallet', paymentController.getWalletBalance);

// NEW CANCELLATION AND REFUND ROUTES
router.get('/cancellation/eligibility/:registrationId', paymentController.getCancellationEligibility);
router.post('/cancel-registration', paymentController.cancelRegistration);

module.exports = router;