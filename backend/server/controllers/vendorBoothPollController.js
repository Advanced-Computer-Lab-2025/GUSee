const VendorBoothPoll = require('../models/VendorBoothPoll');
const Vendor = require('../models/Vendor');
const User = require('../models/User');

/**
 * Create a vendor booth poll
 * Access: requireEventOffice
 * body: { title, description, startDate, endDate, vendorIds: [vendorId], optionsMeta: [{vendorId, note}] }
 */
const createVendorBoothPoll = async (req, res) => {
  try {
    const { title, description, startDate, endDate, vendorIds = [], optionsMeta = [] } = req.body;
    if (!title || !startDate || !endDate || (vendorIds.length === 0 && optionsMeta.length === 0)) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (start >= end) {
      return res.status(400).json({ success: false, message: 'Invalid poll duration' });
    }

    // Build options: prefer optionsMeta entries, fallback to vendorIds
    const options = [];

    // If vendorIds provided, fetch vendor info
    if (vendorIds.length > 0) {
      const vendors = await Vendor.find({ _id: { $in: vendorIds } }).lean();
      vendors.forEach(v => {
        options.push({
          vendor: v._id,
          companyName: v.companyName || v.email,
          logo: v.logo || null
        });
      });
    }

    // Merge/append optionsMeta (if specified by caller)
    for (const meta of optionsMeta) {
      // meta.vendorId optional
      if (meta.vendorId) {
        // avoid duplicates
        if (!options.find(o => String(o.vendor) === String(meta.vendorId))) {
          const v = await Vendor.findById(meta.vendorId).lean();
          if (v) {
            options.push({
              vendor: v._id,
              companyName: v.companyName || v.email,
              logo: v.logo || null,
              note: meta.note || ''
            });
            continue;
          }
        }
      }
      // fallback to free-form option (no vendor ref)
      options.push({
        companyName: meta.companyName || 'Unknown Vendor',
        logo: meta.logo || null,
        note: meta.note || ''
      });
    }

    if (options.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid vendor options provided' });
    }

    const poll = new VendorBoothPoll({
      title,
      description,
      startDate: start,
      endDate: end,
      createdBy: req.user && req.user._id,
      options
    });

    await poll.save();
    return res.status(201).json({ success: true, poll });
  } catch (err) {
    console.error('createVendorBoothPoll error', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * List polls (optional: ?status=active|closed)
 * Access: requireAuth
 */
const listVendorBoothPolls = async (req, res) => {
  try {
    const { status } = req.query;
    const q = {};
    if (status) q.status = status;
    const polls = await VendorBoothPoll.find(q)
      .sort({ createdAt: -1 })
      .populate('createdBy', 'email role')
      .populate('options.vendor', 'companyName logo')
      .lean();
    return res.json({ success: true, polls });
  } catch (err) {
    console.error('listVendorBoothPolls', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Get poll by id
 * Access: requireAuth
 */
const getVendorBoothPoll = async (req, res) => {
  try {
    const { pollId } = req.params;
    const poll = await VendorBoothPoll.findById(pollId)
      .populate('createdBy', 'email role')
      .populate('options.vendor', 'companyName logo')
      .lean();
    if (!poll) return res.status(404).json({ success: false, message: 'Poll not found' });
    return res.json({ success: true, poll });
  } catch (err) {
    console.error('getVendorBoothPoll', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Vote for an option in poll
 * Access: requireAuth
 * body: { optionId }
 * One vote per user per poll. Accepts roles student/staff/ta/professor (validate roles by req.user.role)
 */
const voteVendorBoothPoll = async (req, res) => {
  try {
    const { pollId } = req.params;
    const { optionId } = req.body;
    const userId = req.user && req.user._id;

    if (!optionId) return res.status(400).json({ success: false, message: 'optionId required' });

    const poll = await VendorBoothPoll.findById(pollId);
    if (!poll) return res.status(404).json({ success: false, message: 'Poll not found' });

    // check status and duration
    const now = new Date();
    if (poll.status === 'closed' || now < poll.startDate || now > poll.endDate) {
      return res.status(400).json({ success: false, message: 'Poll is not active' });
    }

    // check user role allowed
    const allowedRoles = ['student', 'staff', 'ta', 'professor'];
    // req.user.role might be stored differently; defend defensively
    const role = (req.user && (req.user.role || req.user.type || req.user.userType || '')).toString().toLowerCase();
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ success: false, message: 'Only Student/Staff/TA/Professor can vote' });
    }

    // ensure user hasn't voted already in any option
    const alreadyVoted = poll.options.some(opt => opt.voters && opt.voters.find(v => String(v) === String(userId)));
    if (alreadyVoted) {
      return res.status(400).json({ success: false, message: 'You have already voted in this poll' });
    }

    // find option
    const opt = poll.options.id(optionId);
    if (!opt) return res.status(404).json({ success: false, message: 'Option not found' });

    opt.votes = (opt.votes || 0) + 1;
    opt.voters = opt.voters || [];
    opt.voters.push(userId);

    await poll.save();
    return res.json({ success: true, message: 'Vote recorded', poll });
  } catch (err) {
    console.error('voteVendorBoothPoll', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  createVendorBoothPoll,
  listVendorBoothPolls,
  getVendorBoothPoll,
  voteVendorBoothPoll
};