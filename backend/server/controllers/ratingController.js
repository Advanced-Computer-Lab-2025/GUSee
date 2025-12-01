const EventRating = require('../models/EventRating');
const EventRegistration = require('../models/EventRegistration');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Conference = require('../models/Conference');
const Workshop = require('../models/Workshop');
const User = require('../models/User');
const mongoose = require('mongoose');
const { sendCommentWarningEmail } = require('../utils/emailService');

// Check if user can rate an event
const canUserRateEvent = async (userId, eventType, eventId) => {
  try {
    const now = new Date();

    // For trips and workshops: must be registered AND end time has passed
    if (eventType === 'trip' || eventType === 'workshop') {
      // Check if user is registered
      const registration = await EventRegistration.findOne({
        eventType: eventType,
        eventId: eventId,
        registeredBy: userId,
        status: { $in: ['registered', 'attended'] }
      });

      if (!registration) {
        return { canRate: false, reason: 'You must be registered for this event to rate it' };
      }

      // Get event and check if end time has passed
      let event;
      if (eventType === 'trip') {
        event = await Trip.findById(eventId);
      } else if (eventType === 'workshop') {
        event = await Workshop.findById(eventId);
      }

      if (!event) {
        return { canRate: false, reason: 'Event not found' };
      }

      if (new Date(event.endDate) > now) {
        return { canRate: false, reason: 'Event has not ended yet' };
      }

      return { canRate: true };
    }

    // For bazaars, conferences, booths: only need end time to have passed
    if (eventType === 'bazaar' || eventType === 'conference' || eventType === 'booth') {
      let event;
      if (eventType === 'bazaar') {
        event = await Bazaar.findById(eventId);
      } else if (eventType === 'conference') {
        event = await Conference.findById(eventId);
      }

      if (!event) {
        return { canRate: false, reason: 'Event not found' };
      }

      if (new Date(event.endDate) > now) {
        return { canRate: false, reason: 'Event has not ended yet' };
      }

      return { canRate: true };
    }

    return { canRate: false, reason: 'Invalid event type' };
  } catch (error) {
    console.error('Error checking if user can rate event:', error);
    return { canRate: false, reason: 'Error checking eligibility' };
  }
};

// Submit a rating for an event
const submitRating = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user._id;

    // Validate event type
    if (!['bazaar', 'trip', 'conference', 'workshop', 'booth'].includes(eventType)) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    // Validate rating
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    // Validate comment length
    if (comment && comment.length > 500) {
      return res.status(400).json({ message: 'Comment must be 500 characters or less' });
    }

    // Check if user can rate this event
    const eligibility = await canUserRateEvent(userId, eventType, eventId);
    if (!eligibility.canRate) {
      return res.status(403).json({ message: eligibility.reason });
    }

    // Check if user has already rated this event
    const existingRating = await EventRating.findOne({
      eventType: eventType,
      eventId: eventId,
      userId: userId
    });

    // Use default rating of 3 if only comment is provided
    const finalRating = rating || 3;

    let ratingDoc;
    if (existingRating) {
      // Update existing rating/comment
      if (rating) {
        existingRating.rating = rating;
      }
      if (comment !== undefined) {
        existingRating.comment = comment.trim() || '';
      }
      await existingRating.save();
      ratingDoc = existingRating;
    } else {
      // Create new rating/comment
      const eventTypeModelMap = {
        'bazaar': 'Bazaar',
        'trip': 'Trip',
        'conference': 'Conference',
        'workshop': 'Workshop',
        'booth': 'Bazaar' // Booths might be part of bazaars
      };

      ratingDoc = new EventRating({
        eventType: eventType,
        eventId: eventId,
        eventTypeModel: eventTypeModelMap[eventType] || 'Bazaar',
        userId: userId,
        rating: finalRating,
        comment: comment ? comment.trim() : ''
      });
      await ratingDoc.save();
    }

    // Populate user info
    await ratingDoc.populate('userId', 'firstName lastName email');

    console.log(`✅ Rating submitted: User ${userId} rated ${eventType} ${eventId} with ${rating} stars`);

    res.status(200).json({
      success: true,
      message: existingRating ? 'Rating updated successfully' : 'Rating submitted successfully',
      rating: {
        id: ratingDoc._id,
        rating: ratingDoc.rating,
        comment: ratingDoc.comment,
        user: {
          firstName: ratingDoc.userId.firstName,
          lastName: ratingDoc.userId.lastName,
          email: ratingDoc.userId.email
        },
        createdAt: ratingDoc.createdAt
      }
    });

  } catch (err) {
    console.error('Error submitting rating:', err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'You have already rated this event' });
    }
    res.status(500).json({ message: 'Server error during rating submission' });
  }
};

// Get ratings for an event
const getEventRatings = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    // Validate event type
    if (!['bazaar', 'trip', 'conference', 'workshop', 'booth'].includes(eventType)) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const ratings = await EventRating.find({
      eventType: eventType,
      eventId: eventId
    })
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    // Calculate average rating
    const totalRating = ratings.reduce((sum, r) => sum + r.rating, 0);
    const averageRating = ratings.length > 0 ? totalRating / ratings.length : 0;

    res.status(200).json({
      success: true,
      ratings: ratings.map(r => ({
        id: r._id,
        rating: r.rating,
        comment: r.comment,
        user: {
          firstName: r.userId.firstName,
          lastName: r.userId.lastName,
          email: r.userId.email
        },
        createdAt: r.createdAt
      })),
      averageRating: Math.round(averageRating * 10) / 10, // Round to 1 decimal
      totalRatings: ratings.length
    });

  } catch (err) {
    console.error('Error fetching event ratings:', err);
    res.status(500).json({ message: 'Server error fetching ratings' });
  }
};

// Get user's rating for an event (if exists)
const getUserRating = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    const rating = await EventRating.findOne({
      eventType: eventType,
      eventId: eventId,
      userId: userId
    }).lean();

    if (!rating) {
      return res.status(200).json({
        success: true,
        rating: null,
        canRate: false
      });
    }

    // Check if user can still rate (for updating)
    const eligibility = await canUserRateEvent(userId, eventType, eventId);

    res.status(200).json({
      success: true,
      rating: {
        id: rating._id,
        rating: rating.rating,
        comment: rating.comment,
        createdAt: rating.createdAt
      },
      canRate: eligibility.canRate
    });

  } catch (err) {
    console.error('Error fetching user rating:', err);
    res.status(500).json({ message: 'Server error fetching user rating' });
  }
};

// Check if user can rate an event
const checkRatingEligibility = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    const eligibility = await canUserRateEvent(userId, eventType, eventId);

    res.status(200).json({
      success: true,
      canRate: eligibility.canRate,
      reason: eligibility.reason || null
    });

  } catch (err) {
    console.error('Error checking rating eligibility:', err);
    res.status(500).json({ message: 'Server error checking eligibility' });
  }
};

// Get all ratings/comments (Admin only)
const getAllRatings = async (req, res) => {
  try {
    const ratings = await EventRating.find({})
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      ratings: ratings.map(r => ({
        id: r._id,
        eventType: r.eventType,
        eventId: r.eventId,
        rating: r.rating,
        comment: r.comment,
        user: {
          id: r.userId._id,
          firstName: r.userId.firstName,
          lastName: r.userId.lastName,
          email: r.userId.email
        },
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      })),
      total: ratings.length
    });

  } catch (err) {
    console.error('Error fetching all ratings:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching ratings' 
    });
  }
};

// Delete a rating/comment (Admin only)
const deleteRating = async (req, res) => {
  try {
    const { ratingId } = req.params;

    if (!ratingId) {
      return res.status(400).json({
        success: false,
        message: 'Rating ID is required'
      });
    }

    // Find rating and populate user info
    const rating = await EventRating.findById(ratingId)
      .populate('userId', 'firstName lastName email role');
    
    if (!rating) {
      return res.status(404).json({
        success: false,
        message: 'Rating not found'
      });
    }

    // Only send warning email if there's a comment and user is student/staff/ta/professor/event_office
    const allowedRoles = ['student', 'staff', 'ta', 'professor', 'event_office'];
    const shouldSendEmail = rating.comment && 
                           rating.userId && 
                           allowedRoles.includes(rating.userId.role);

    // Get event name for email
    let eventName = 'Event';
    try {
      if (rating.eventType === 'bazaar') {
        const event = await Bazaar.findById(rating.eventId).select('name');
        if (event) eventName = event.name;
      } else if (rating.eventType === 'trip') {
        const event = await Trip.findById(rating.eventId).select('name');
        if (event) eventName = event.name;
      } else if (rating.eventType === 'workshop') {
        const event = await Workshop.findById(rating.eventId).select('name');
        if (event) eventName = event.name;
      } else if (rating.eventType === 'conference') {
        const event = await Conference.findById(rating.eventId).select('name');
        if (event) eventName = event.name;
      }
    } catch (eventErr) {
      console.error('Error fetching event name for email:', eventErr);
      // Continue with default event name
    }

    // Store comment content before deletion (for email)
    const commentContent = rating.comment || '';
    const userEmail = rating.userId?.email;
    const userName = rating.userId ? `${rating.userId.firstName} ${rating.userId.lastName}`.trim() : 'User';

    // Delete the rating
    await EventRating.findByIdAndDelete(ratingId);

    console.log(`✅ Rating deleted by admin: ${ratingId}`);

    // Send warning email if applicable
    if (shouldSendEmail && userEmail && commentContent) {
      try {
        await sendCommentWarningEmail(userEmail, userName, commentContent, eventName);
        console.log(`✅ Warning email sent to ${userEmail} for deleted comment`);
      } catch (emailErr) {
        console.error('❌ Error sending warning email:', emailErr);
        // Don't fail the deletion if email fails
      }
    }

    res.status(200).json({
      success: true,
      message: 'Rating/comment deleted successfully',
      emailSent: shouldSendEmail && userEmail && commentContent
    });

  } catch (err) {
    console.error('Error deleting rating:', err);
    res.status(500).json({
      success: false,
      message: 'Server error deleting rating'
    });
  }
};

module.exports = {
  submitRating,
  getEventRatings,
  getUserRating,
  checkRatingEligibility,
  getAllRatings,
  deleteRating
};

