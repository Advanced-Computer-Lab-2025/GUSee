const Poll = require('../models/Poll');
const PollVote = require('../models/PollVote');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * Create a poll for vendors (Events Office)
 */
const createPoll = async (req, res) => {
  try {
    const { title, description, startDate, endDate, boothStartDate, boothEndDate, location, vendors } = req.body;

    // Validate required fields
    if (!title || !startDate || !endDate || !boothStartDate || !boothEndDate || !location || !vendors || !Array.isArray(vendors) || vendors.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required: title, startDate, endDate, boothStartDate, boothEndDate, location, and at least 2 vendors'
      });
    }

    // Validate dates
    const pollStart = new Date(startDate);
    const pollEnd = new Date(endDate);
    const boothStart = new Date(boothStartDate);
    const boothEnd = new Date(boothEndDate);
    const now = new Date();

    if (isNaN(pollStart.getTime()) || isNaN(pollEnd.getTime()) || isNaN(boothStart.getTime()) || isNaN(boothEnd.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format'
      });
    }

    if (pollEnd <= pollStart) {
      return res.status(400).json({
        success: false,
        message: 'Poll end date must be after start date'
      });
    }

    if (boothEnd <= boothStart) {
      return res.status(400).json({
        success: false,
        message: 'Booth end date must be after start date'
      });
    }

    // Validate vendors
    const validatedVendors = [];
    for (const vendor of vendors) {
      if (!vendor.vendorId || !vendor.vendorName) {
        return res.status(400).json({
          success: false,
          message: 'Each vendor must have vendorId and vendorName'
        });
      }

      // Verify vendor exists
      const vendorDoc = await Vendor.findById(vendor.vendorId);
      if (!vendorDoc) {
        return res.status(400).json({
          success: false,
          message: `Vendor with ID ${vendor.vendorId} not found`
        });
      }

      validatedVendors.push({
        vendorId: vendor.vendorId,
        vendorName: vendor.vendorName,
        description: vendor.description || '',
        voteCount: 0
      });
    }

    // Get the Event Office user who created this poll
    let createdBy = null;
    if (req.user && req.user._id) {
      createdBy = req.user._id;
    } else if (req.user && req.user.email) {
      const eventOfficeUser = await User.findOne({
        email: req.user.email,
        role: { $in: ['event_office', 'admin'] }
      });
      if (eventOfficeUser) {
        createdBy = eventOfficeUser._id;
      }
    }

    if (!createdBy) {
      return res.status(401).json({
        success: false,
        message: 'Unable to identify event office user'
      });
    }

    // Determine poll status
    let status = 'upcoming';
    if (pollStart <= now && pollEnd >= now) {
      status = 'active';
    } else if (pollEnd < now) {
      status = 'completed';
    }

    // Create poll
    const poll = new Poll({
      title: title.trim(),
      description: description ? description.trim() : '',
      startDate: pollStart,
      endDate: pollEnd,
      boothStartDate: boothStart,
      boothEndDate: boothEnd,
      location: location.trim(),
      vendors: validatedVendors,
      status: status,
      createdBy: createdBy
    });

    await poll.save();

    console.log(`✅ Poll created: ${poll.title} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'Poll created successfully',
      poll: {
        id: poll._id,
        title: poll.title,
        startDate: poll.startDate,
        endDate: poll.endDate,
        status: poll.status,
        vendorsCount: poll.vendors.length
      }
    });

  } catch (err) {
    console.error('Error creating poll:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during poll creation'
    });
  }
};

/**
 * Vote for a vendor in a poll (Student/Staff/TA/Professor)
 */
const voteOnPoll = async (req, res) => {
  try {
    const { pollId } = req.params;
    const { vendorId } = req.body;
    const userId = req.user._id;

    // Validate poll ID
    if (!mongoose.Types.ObjectId.isValid(pollId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid poll ID format'
      });
    }

    // Validate vendor ID
    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vendor ID format'
      });
    }

    // Find poll
    const poll = await Poll.findById(pollId);
    if (!poll) {
      return res.status(404).json({
        success: false,
        message: 'Poll not found'
      });
    }

    // Check if poll is active
    const now = new Date();
    if (poll.status !== 'active' || poll.startDate > now || poll.endDate < now) {
      return res.status(400).json({
        success: false,
        message: 'Poll is not currently active'
      });
    }

    // Check if vendor is in the poll
    const vendorInPoll = poll.vendors.find(v => v.vendorId.toString() === vendorId.toString());
    if (!vendorInPoll) {
      return res.status(400).json({
        success: false,
        message: 'Vendor is not part of this poll'
      });
    }

    // Get user role
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!['student', 'staff', 'ta', 'professor'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only students, staff, TA, and professors can vote on polls'
      });
    }

    // Check if user has already voted
    const existingVote = await PollVote.findOne({
      pollId: pollId,
      userId: userId
    });

    if (existingVote) {
      // Update existing vote
      const oldVendorId = existingVote.vendorId.toString();
      existingVote.vendorId = vendorId;
      await existingVote.save();

      // Update vote counts
      const oldVendor = poll.vendors.find(v => v.vendorId.toString() === oldVendorId);
      if (oldVendor) {
        oldVendor.voteCount = Math.max(0, oldVendor.voteCount - 1);
      }
      vendorInPoll.voteCount = (vendorInPoll.voteCount || 0) + 1;
      await poll.save();

      console.log(`✅ Vote updated: User ${userId} changed vote to vendor ${vendorId} in poll ${pollId}`);
    } else {
      // Create new vote
      const vote = new PollVote({
        pollId: pollId,
        vendorId: vendorId,
        userId: userId,
        userRole: user.role
      });
      await vote.save();

      // Update vote count
      vendorInPoll.voteCount = (vendorInPoll.voteCount || 0) + 1;
      await poll.save();

      console.log(`✅ Vote cast: User ${userId} voted for vendor ${vendorId} in poll ${pollId}`);
    }

    res.status(200).json({
      success: true,
      message: existingVote ? 'Vote updated successfully' : 'Vote cast successfully',
      poll: {
        id: poll._id,
        title: poll.title,
        vendors: poll.vendors.map(v => ({
          vendorId: v.vendorId,
          vendorName: v.vendorName,
          voteCount: v.voteCount
        }))
      }
    });

  } catch (err) {
    console.error('Error voting on poll:', err);
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'You have already voted on this poll'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Server error during voting'
    });
  }
};

/**
 * Get all polls (for users to view and vote)
 */
const getAllPolls = async (req, res) => {
  try {
    const polls = await Poll.find({
      status: { $in: ['upcoming', 'active', 'completed'] }
    })
      .populate('createdBy', 'firstName lastName email')
      .sort({ startDate: -1 })
      .lean();

    // Get user's votes if authenticated
    let userVotes = {};
    if (req.user && req.user._id) {
      const votes = await PollVote.find({
        userId: req.user._id
      }).lean();
      votes.forEach(vote => {
        userVotes[vote.pollId.toString()] = vote.vendorId.toString();
      });
    }

    const formattedPolls = polls.map(poll => ({
      id: poll._id,
      title: poll.title,
      description: poll.description,
      startDate: poll.startDate,
      endDate: poll.endDate,
      boothStartDate: poll.boothStartDate,
      boothEndDate: poll.boothEndDate,
      location: poll.location,
      status: poll.status,
      vendors: poll.vendors.map(v => ({
        vendorId: v.vendorId,
        vendorName: v.vendorName,
        description: v.description,
        voteCount: v.voteCount || 0
      })),
      userVote: userVotes[poll._id.toString()] || null,
      createdAt: poll.createdAt
    }));

    res.status(200).json({
      success: true,
      polls: formattedPolls,
      total: formattedPolls.length
    });

  } catch (err) {
    console.error('Error fetching polls:', err);
    res.status(500).json({
      success: false,
      message: 'Server error fetching polls'
    });
  }
};

module.exports = {
  createPoll,
  voteOnPoll,
  getAllPolls
};

