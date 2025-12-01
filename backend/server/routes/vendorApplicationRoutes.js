const express = require('express');
const router = express.Router();
const { getMyApplications, sendQRCodesToVendor } = require('../controllers/vendorApplicationController');
const requireVendor = require('../middleware/requireVendor');

// Vendor application routes - Vendor only
router.get('/my-applications', requireVendor, getMyApplications);
router.post('/:applicationType/:applicationId/send-qr-codes', requireVendor, sendQRCodesToVendor);

module.exports = router;

