const VendorPoll = require('../models/VendorPoll');
const Vendor = require('../models/Vendor');
const Notification = require('../models/Notification');

// Create a new vendor poll (Admin/Event Office only)
exports.createVendorPoll = async (req, res) => {
  try {
    // req.user might NOT exist anymore, so make it optional
    const userId = req.user ? req.user._id : null;

    const {
      title,
      description,
      vendors,
      startDate,
      endDate,
      allowMultipleVotes,
      maxVotesPerUser,
      durationLabel 
    } = req.body;

    if (!title || !description || !vendors || !Array.isArray(vendors) || vendors.length === 0) {
      return res.status(400).json({ 
        message: 'Title, description, and at least one vendor are required' 
      });
    }

    if (!endDate) {
      return res.status(400).json({ message: 'End date is required' });
    }

    // Validate vendors exist
    const vendorIds = vendors.map(v => v.vendorId);
    const existingVendors = await Vendor.find({ _id: { $in: vendorIds } });

    if (existingVendors.length !== vendorIds.length) {
      return res.status(400).json({ message: 'One or more vendors not found' });
    }

    const formattedVendors = vendors.map(v => {
      const vendor = existingVendors.find(ev => ev._id.toString() === v.vendorId);
      return {
        vendorId: v.vendorId,
        companyName: vendor.companyName,
        description: v.description || '',
        votes: 0,
        voters: []
      };
    });

    const poll = new VendorPoll({
      title,
      description,
      vendors: formattedVendors,
      startDate: startDate || new Date(),
      endDate: new Date(endDate),
      allowMultipleVotes: allowMultipleVotes || false,
      maxVotesPerUser: maxVotesPerUser || 1,
      // can be null if no logged-in user
      createdBy: userId,
      isActive: true,
      status: 'active',
      totalVotes: 0,
      durationLabel: durationLabel || '' 
    });

    await poll.save();

    await createPollNotification(poll);

    res.status(201).json({
      message: 'Vendor poll created successfully',
      poll
    });
  } catch (error) {
    console.error('Create vendor poll error:', error);
    res.status(500).json({ message: error.message || 'Failed to create vendor poll' });
  }
};


// Helper function to create notifications for new poll
async function createPollNotification(poll) {
  try {
    const eligibleRoles = ['student', 'staff', 'ta', 'professor'];
    
    for (const role of eligibleRoles) {
      const notification = new Notification({
        type: 'vendor_poll_created',
        title: `New Vendor Poll: ${poll.title}`,
        message: `Vote for your favorite vendors! ${poll.description}`,
        recipientRole: role,
        recipientId: null,
        relatedEntity: {
          type: 'vendorPoll',
          id: poll._id
        },
        // SAFE even if poll.createdBy is null
        createdBy: poll.createdBy ? poll.createdBy.toString() : null,
        isRead: false
      });

      await notification.save();
    }
  } catch (error) {
    console.error('Create poll notification error:', error);
  }
}


// Get all active polls
exports.getActivePolls = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const now = new Date();

    const query = {
      isActive: true,
      status: 'active',
      startDate: { $lte: now },
      endDate: { $gte: now }
    };

    const polls = await VendorPoll.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const count = await VendorPoll.countDocuments(query);

    res.json({
      polls,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      total: count
    });
  } catch (error) {
    console.error('Get active polls error:', error);
    res.status(500).json({ message: error.message || 'Failed to get active polls' });
  }
};

// Get poll by ID
exports.getPollById = async (req, res) => {
  try {
    const { pollId } = req.params;
    const userId = req.user._id;

    const poll = await VendorPoll.findById(pollId).lean();

    if (!poll) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    // Check if user has voted
    const hasVoted = poll.vendors.some(vendor =>
      vendor.voters.some(voter => voter.userId.toString() === userId.toString())
    );

    // Get user's vote count
    let userVoteCount = 0;
    poll.vendors.forEach(vendor => {
      if (vendor.voters.some(voter => voter.userId.toString() === userId.toString())) {
        userVoteCount++;
      }
    });

    // Get user's voted vendors
    const userVotes = [];
    poll.vendors.forEach(vendor => {
      if (vendor.voters.some(voter => voter.userId.toString() === userId.toString())) {
        userVotes.push(vendor.vendorId);
      }
    });

    res.json({
      poll,
      userHasVoted: hasVoted,
      userVoteCount,
      userVotes,
      canVote: userVoteCount < poll.maxVotesPerUser && new Date() < new Date(poll.endDate)
    });
  } catch (error) {
    console.error('Get poll error:', error);
    res.status(500).json({ message: error.message || 'Failed to get poll' });
  }
};

// Vote for a vendor
exports.voteForVendor = async (req, res) => {
  try {
    const userId = req.user._id;
    const { pollId, vendorId } = req.body;

    if (!pollId || !vendorId) {
      return res.status(400).json({ message: 'Poll ID and Vendor ID are required' });
    }

    const poll = await VendorPoll.findById(pollId);

    if (!poll) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    // Check if poll is active and not expired
    const now = new Date();
    if (!poll.isActive || poll.status !== 'active') {
      return res.status(400).json({ message: 'Poll is not active' });
    }

    if (now < new Date(poll.startDate)) {
      return res.status(400).json({ message: 'Poll has not started yet' });
    }

    if (now > new Date(poll.endDate)) {
      return res.status(400).json({ message: 'Poll has ended' });
    }

    // Find the vendor in the poll
    const vendorIndex = poll.vendors.findIndex(
      v => v.vendorId.toString() === vendorId.toString()
    );

    if (vendorIndex === -1) {
      return res.status(404).json({ message: 'Vendor not found in this poll' });
    }

    // Check if user has already voted for this vendor
    const hasVotedForVendor = poll.vendors[vendorIndex].voters.some(
      voter => voter.userId.toString() === userId.toString()
    );

    if (hasVotedForVendor) {
      return res.status(400).json({ message: 'You have already voted for this vendor' });
    }

    // Check vote limit
    const userVoteCount = poll.getUserVoteCount(userId);
    if (userVoteCount >= poll.maxVotesPerUser) {
      return res.status(400).json({ 
        message: `You have reached the maximum number of votes (${poll.maxVotesPerUser})` 
      });
    }

    // Add vote
    poll.vendors[vendorIndex].voters.push({
      userId,
      votedAt: new Date()
    });
    poll.vendors[vendorIndex].votes += 1;
    poll.totalVotes += 1;

    await poll.save();

    res.json({
      message: 'Vote recorded successfully',
      poll: {
        _id: poll._id,
        title: poll.title,
        totalVotes: poll.totalVotes,
        userVoteCount: userVoteCount + 1,
        remainingVotes: poll.maxVotesPerUser - (userVoteCount + 1)
      }
    });
  } catch (error) {
    console.error('Vote for vendor error:', error);
    res.status(500).json({ message: error.message || 'Failed to record vote' });
  }
};

// Remove vote (if allowed)
exports.removeVote = async (req, res) => {
  try {
    const userId = req.user._id;
    const { pollId, vendorId } = req.body;

    if (!pollId || !vendorId) {
      return res.status(400).json({ message: 'Poll ID and Vendor ID are required' });
    }

    const poll = await VendorPoll.findById(pollId);

    if (!poll) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    // Check if poll is still active
    if (new Date() > new Date(poll.endDate)) {
      return res.status(400).json({ message: 'Cannot remove vote after poll has ended' });
    }

    // Find the vendor
    const vendorIndex = poll.vendors.findIndex(
      v => v.vendorId.toString() === vendorId.toString()
    );

    if (vendorIndex === -1) {
      return res.status(404).json({ message: 'Vendor not found in this poll' });
    }

    // Find and remove the vote
    const voterIndex = poll.vendors[vendorIndex].voters.findIndex(
      voter => voter.userId.toString() === userId.toString()
    );

    if (voterIndex === -1) {
      return res.status(400).json({ message: 'You have not voted for this vendor' });
    }

    poll.vendors[vendorIndex].voters.splice(voterIndex, 1);
    poll.vendors[vendorIndex].votes -= 1;
    poll.totalVotes -= 1;

    await poll.save();

    res.json({
      message: 'Vote removed successfully',
      poll: {
        _id: poll._id,
        title: poll.title,
        totalVotes: poll.totalVotes
      }
    });
  } catch (error) {
    console.error('Remove vote error:', error);
    res.status(500).json({ message: error.message || 'Failed to remove vote' });
  }
};

// Get poll results
exports.getPollResults = async (req, res) => {
  try {
    const { pollId } = req.params;

    const poll = await VendorPoll.findById(pollId)
      .populate('vendors.vendorId', 'companyName email')
      .lean();

    if (!poll) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    // Sort vendors by votes
    const results = poll.vendors
      .map(v => ({
        vendorId: v.vendorId,
        companyName: v.companyName,
        description: v.description,
        votes: v.votes,
        percentage: poll.totalVotes > 0 ? ((v.votes / poll.totalVotes) * 100).toFixed(2) : 0
      }))
      .sort((a, b) => b.votes - a.votes);

    res.json({
      poll: {
        _id: poll._id,
        title: poll.title,
        description: poll.description,
        totalVotes: poll.totalVotes,
        startDate: poll.startDate,
        endDate: poll.endDate,
        status: poll.status,
        isActive: poll.isActive
      },
      results
    });
  } catch (error) {
    console.error('Get poll results error:', error);
    res.status(500).json({ message: error.message || 'Failed to get poll results' });
  }
};

// Close poll (Admin/Event Office only)
exports.closePoll = async (req, res) => {
  try {
    const { pollId } = req.params;

    const poll = await VendorPoll.findById(pollId);

    if (!poll) {
      return res.status(404).json({ message: 'Poll not found' });
    }

    poll.status = 'closed';
    poll.isActive = false;
    await poll.save();

    res.json({
      message: 'Poll closed successfully',
      poll
    });
  } catch (error) {
    console.error('Close poll error:', error);
    res.status(500).json({ message: error.message || 'Failed to close poll' });
  }
};

// Get all polls (Admin/Event Office only)
exports.getAllPolls = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const query = {};
    if (status) {
      query.status = status;
    }

    const polls = await VendorPoll.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const count = await VendorPoll.countDocuments(query);

    res.json({
      polls,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      total: count
    });
  } catch (error) {
    console.error('Get all polls error:', error);
    res.status(500).json({ message: error.message || 'Failed to get polls' });
  }
};
