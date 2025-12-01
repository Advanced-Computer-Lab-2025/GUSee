const express = require('express');
const router = express.Router();
const { verifyEmail, resendVerification } = require('../controllers/verificationController');

// Verify email with token or user ID in path
router.get('/email', verifyEmail);
router.get('/email/:userId', verifyEmail);

// Resend verification email
router.post('/resend-verification', resendVerification);

module.exports = router;