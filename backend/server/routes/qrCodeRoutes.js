const express = require('express');
const router = express.Router();
const { generateQRCode, generateTripDiscountQRCode, redeemTripDiscountQRCode } = require('../controllers/qrCodeController');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// QR code routes - Event Office only
router.post('/bazaar/:bazaarId/generate', requireEventOffice, generateQRCode);

// Trip discount QR routes - registered users
router.post('/trip/:tripId/discount/generate', requireRegistrationAuth, generateTripDiscountQRCode);
router.post('/trip/discount/redeem', requireRegistrationAuth, redeemTripDiscountQRCode);

module.exports = router;

