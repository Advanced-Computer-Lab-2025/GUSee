const express = require('express');
const router = express.Router();
const { generateQRCode } = require('../controllers/qrCodeController');
const requireEventOffice = require('../middleware/requireEventOffice');

// QR code routes - Event Office only
router.post('/bazaar/:bazaarId/generate', requireEventOffice, generateQRCode);

module.exports = router;

