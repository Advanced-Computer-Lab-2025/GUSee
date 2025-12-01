const express = require('express');
const router = express.Router();
const {
  createVendorBoothPoll,
  listVendorBoothPolls,
  getVendorBoothPoll,
  voteVendorBoothPoll
} = require('../controllers/vendorBoothPollController');

const requireEventOffice = require('../middleware/requireEventOffice');
const requireAuth = require('../middleware/requireAuth');
const Vendor = require('../models/Vendor');

// Create poll (Event Office only)
router.post('/', requireEventOffice, createVendorBoothPoll);

// List polls (authenticated)
router.get('/', requireAuth, listVendorBoothPolls);

// Get single poll
router.get('/:pollId', requireAuth, getVendorBoothPoll);

// Vote
router.post('/:pollId/vote', requireAuth, voteVendorBoothPoll);

// Helper: list active vendors (simple list) — used by frontend when creating polls
router.get('/helpers/vendors/list', requireEventOffice, async (req, res) => {
  try {
    const vendors = await Vendor.find({ status: 'active' }).select('companyName logo email').lean();
    return res.json({ success: true, vendors });
  } catch (err) {
    console.error('vendor list helper', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;