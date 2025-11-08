const express = require('express');
const { getUpcoming, searchEvents } = require('../controllers/publicEventController');
const requireLogin = require('../middleware/requireLogin');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const User = require('../models/User');
const eventController = require('../controllers/eventController');
const { verifyEventOffice } = require('../controllers/eventController');

const router = express.Router();

// Protect everything, but allow dummy admin reads without login
router.use((req, res, next) => {
  const isDummyAdmin = (req.query?.dummy || '') === '1' && req.path.startsWith('/admin');
  if (isDummyAdmin) return next();
  return requireLogin(req, res, next);
});

// ==================== ENHANCED FILTERING ROUTE ====================
router.get('/filter', async (req, res) => {
  try {
    console.log('🔍 Secure event filtering requested');
    await eventController.getAllEventsWithFilters(req, res);
  } catch (error) {
    console.error('❌ Error in secure event filter route:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to filter events',
      error: error.message
    });
  }
});

// ==================== EXISTING ROUTES ====================
router.get('/upcoming', getUpcoming);
router.get('/search', searchEvents);

// Admin-only guard using session-based req.user
function requireAdmin(req, res, next) {
  try {
    if (!req?.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }
    return next();
  } catch (e) {
    return res.status(403).json({ message: 'Admin access required' });
  }
}

// Map type to model
const typeToModel = {
  bazaar: Bazaar,
  trip: Trip,
  conference: Conference,
  workshop: Workshop
};

// Simple in-file dummy datasets (used when ?dummy=1 or DB is empty)
const dummy = {
  bazaar: [
    {
      _id: 'bzr_dummy_1',
      name: 'Spring Bazaar',
      location: 'GUC Cairo',
      description: 'Student clubs market and activities',
      startDate: new Date(Date.now() + 3*24*3600e3),
      endDate: new Date(Date.now() + 4*24*3600e3),
      registrationDeadline: new Date(Date.now() + 2*24*3600e3),
      status: 'upcoming',
      createdBy: 'events-office-system'
    }
  ],
  trip: [
    {
      _id: 'trp_dummy_1',
      name: 'Alexandria Cultural Trip',
      location: 'Alexandria',
      price: 350,
      description: 'One-day museum and library visit',
      startDate: new Date(Date.now() + 10*24*3600e3),
      endDate: new Date(Date.now() + 11*24*3600e3),
      capacity: 40,
      registrationDeadline: new Date(Date.now() + 8*24*3600e3),
      status: 'upcoming',
      createdBy: 'events-office-system'
    }
  ],
  conference: [
    {
      _id: 'cnf_dummy_1',
      name: 'Tech Innovation Summit',
      description: 'Talks and panels on emerging tech',
      agenda: 'Keynotes · Panels · Networking',
      location: 'GUC Cairo',
      requiredBudget: 10000,
      startDate: new Date(Date.now() + 20*24*3600e3),
      endDate: new Date(Date.now() + 21*24*3600e3),
      status: 'published',
      isPublic: true,
      createdBy: 'events-office-system'
    }
  ],
  workshop: [
    {
      _id: 'wrk_dummy_1',
      name: 'Intro to Machine Learning',
      description: 'Hands-on ML workshop',
      agenda: 'Basics · Hands-on · Q&A',
      location: 'GUC Cairo',
      faculty: 'IET',
      professors: ['Dr. Ahmed'],
      requiredBudget: 0,
      fundingSource: 'GUC',
      capacity: 60,
      registrationDeadline: new Date(Date.now() + 6*24*3600e3),
      startDate: new Date(Date.now() + 7*24*3600e3),
      endDate: new Date(Date.now() + 7*24*3600e3 + 3*3600e3),
      status: 'approved',
      isPublished: true,
      createdBy: 'professor-system'
    }
  ]
};

// ===== Admin Users APIs =====
// List users (with optional status filter), allow dummy for quick preview
router.get('/admin-users', async (req, res, next) => {
  if (!isDummyRequest(req)) return requireAdmin(req, res, next);
  return next();
}, async (req, res) => {
  try {
    if (isDummyRequest(req)) {
      const users = [
        { _id: 'u1', firstName: 'System', lastName: 'Administrator', email: 'admin@guc.edu.eg', role: 'admin', status: 'active' },
        { _id: 'u2', firstName: 'Event', lastName: 'Office', email: 'events@guc.edu.eg', role: 'event_office', status: 'active' },
        { _id: 'u3', firstName: 'Alice', lastName: 'Student', email: 'alice@student.guc.edu.eg', role: 'student', status: 'active' },
        { _id: 'u4', firstName: 'Bob', lastName: 'Professor', email: 'bob@guc.edu.eg', role: 'professor', status: 'blocked' }
      ];
      return res.json({ count: users.length, results: users, source: 'dummy' });
    }
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;
    const users = await User.find(filter).select('_id firstName lastName email role status createdAt').lean();
    return res.json({ count: users.length, results: users, source: 'db' });
  } catch (err) {
    console.error('Admin list users error:', err);
    return res.status(500).json({ message: 'Server error listing users' });
  }
});

// Block user
router.put('/admin-users/:id/block', async (req, res, next) => {
  if (!isDummyRequest(req)) return requireAdmin(req, res, next);
  return next();
}, async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.status = 'blocked';
    await user.save();
    return res.json({ message: 'User blocked', id });
  } catch (err) {
    console.error('Admin block user error:', err);
    return res.status(500).json({ message: 'Server error blocking user' });
  }
});

// Unblock user
router.put('/admin-users/:id/unblock', async (req, res, next) => {
  if (!isDummyRequest(req)) return requireAdmin(req, res, next);
  return next();
}, async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.status = 'active';
    await user.save();
    return res.json({ message: 'User unblocked', id });
  } catch (err) {
    console.error('Admin unblock user error:', err);
    return res.status(500).json({ message: 'Server error unblocking user' });
  }
});

// Create admin/event_office accounts (allow dummy=1 to bypass auth for dev)
router.post('/admin-users', (req, res, next) => {
  if (isDummyRequest(req)) return next();
  return requireAdmin(req, res, next);
}, async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body || {};
    if (!firstName || !lastName || !email || !password || !role) {
      return res.status(400).json({ message: 'firstName, lastName, email, password, role are required' });
    }
    if (!['admin', 'event_office'].includes(role)) {
      return res.status(400).json({ message: 'role must be admin or event_office' });
    }
    const exists = await User.findOne({ email: email.toLowerCase().trim() }).lean();
    if (exists) return res.status(409).json({ message: 'Email already in use' });

    const user = new User({
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      email: String(email).toLowerCase().trim(),
      password: String(password),
      role: role,
      status: 'active'
    });
    await user.save();
    const dto = {
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt
    };
    return res.status(201).json({ message: 'User created', user: dto });
  } catch (err) {
    console.error('Admin create user error:', err);
    return res.status(500).json({ message: 'Server error creating user' });
  }
});

// Best-effort registration counter (no dedicated registrations model exists)
function getRegistrationCount(doc) {
  if (!doc) return 0;
  const candidates = [
    doc.attendees,
    doc.participants,
    doc.participantIds,
    doc.registrations,
    doc.registeredUsers,
    doc.enrolled,
    doc.rsvps,
    doc.signups,
  ];
  for (const arr of candidates) {
    if (Array.isArray(arr)) return arr.length;
  }
  // If there is a numeric field commonly used
  const numeric = [
    doc.attendeesCount,
    doc.participantsCount,
    doc.registrationsCount,
    doc.signupsCount
  ].find(v => typeof v === 'number' && !Number.isNaN(v));
  return typeof numeric === 'number' ? numeric : 0;
}

// DELETE /api/secure/events/admin/:type/:id
// Allows admin to delete an event only if zero registrations
router.delete('/admin/:type/:id', requireAdmin, async (req, res) => {
  try {
    const { type, id } = req.params;
    const Model = typeToModel[type];
    if (!Model) return res.status(400).json({ message: 'Unknown event type' });

    const doc = await Model.findById(id);
    if (!doc) return res.status(404).json({ message: 'Event not found' });

    const count = getRegistrationCount(doc);
    if (count > 0) {
      return res.status(409).json({ message: 'Cannot delete: event has registrations', registrations: count });
    }

    // Soft delete
    doc.deleted = true;
    doc.deletedAt = new Date();
    await doc.save();
    return res.json({ message: 'Event deleted (soft)', id, type });
  } catch (err) {
    console.error('Admin delete error:', err);
    return res.status(500).json({ message: 'Server error during delete' });
  }
});

// Restore endpoint: PUT /api/secure/events/admin/:type/:id/restore
router.put('/admin/:type/:id/restore', requireAdmin, async (req, res) => {
  try {
    const { type, id } = req.params;
    const Model = typeToModel[type];
    if (!Model) return res.status(400).json({ message: 'Unknown event type' });
    const doc = await Model.findById(id);
    if (!doc) return res.status(404).json({ message: 'Event not found' });
    doc.deleted = false;
    doc.deletedAt = undefined;
    await doc.save();
    return res.json({ message: 'Event restored', id, type });
  } catch (err) {
    console.error('Admin restore error:', err);
    return res.status(500).json({ message: 'Server error during restore' });
  }
});

// Helper: allow dummy preview without admin
function isDummyRequest(req) {
  return (req.query?.dummy || '') === '1';
}

// GET /api/secure/events/admin/:type -> list all docs of a specific type (admin POV)
router.get('/admin/:type', async (req, res, next) => {
  if (!isDummyRequest(req)) return requireAdmin(req, res, next);
  return next();
}, async (req, res) => {
  try {
    const { type } = req.params;
    const Model = typeToModel[type];
    if (!Model) return res.status(400).json({ message: 'Unknown event type' });
    // if ?dummy=1 return dummy outright
    if (isDummyRequest(req)) {
      const items = dummy[type] || [];
      return res.json({ type, count: items.length, results: items });
    }
    const docs = await Model.find({ deleted: { $ne: true } }).lean();
    if (!docs || docs.length === 0) {
      const items = dummy[type] || [];
      return res.json({ type, count: items.length, results: items, source: 'dummy' });
    }
    return res.json({ type, count: docs.length, results: docs, source: 'db' });
  } catch (err) {
    console.error('Admin list type error:', err);
    return res.status(500).json({ message: 'Server error listing events' });
  }
});

// GET /api/secure/events/admin -> list all docs across types (admin POV)
router.get('/admin', async (req, res, next) => {
  if (!isDummyRequest(req)) return requireAdmin(req, res, next);
  return next();
}, async (req, res) => {
  try {
    if (isDummyRequest(req)) {
      return res.json({
        counts: {
          bazaar: dummy.bazaar.length,
          trip: dummy.trip.length,
          conference: dummy.conference.length,
          workshop: dummy.workshop.length
        },
        results: dummy,
        source: 'dummy'
      });
    }

    const [bazaars, trips, conferences, workshops] = await Promise.all([
      Bazaar.find({ deleted: { $ne: true } }).lean(),
      Trip.find({ deleted: { $ne: true } }).lean(),
      Conference.find({ deleted: { $ne: true } }).lean(),
      Workshop.find({ deleted: { $ne: true } }).lean()
    ]);

    const allEmpty = [bazaars, trips, conferences, workshops].every(arr => !arr || arr.length === 0);
    if (allEmpty) {
      return res.json({
        counts: {
          bazaar: dummy.bazaar.length,
          trip: dummy.trip.length,
          conference: dummy.conference.length,
          workshop: dummy.workshop.length
        },
        results: dummy,
        source: 'dummy'
      });
    }
    return res.json({
      counts: {
        bazaar: bazaars.length,
        trip: trips.length,
        conference: conferences.length,
        workshop: workshops.length
      },
      results: {
        bazaar: bazaars,
        trip: trips,
        conference: conferences,
        workshop: workshops
      },
      source: 'db'
    });
  } catch (err) {
    console.error('Admin list all error:', err);
    return res.status(500).json({ message: 'Server error listing all events' });
  }
});

// ==================== EVENT RATINGS & COMMENTS ROUTES ====================

// Rate an event
router.post('/:eventType/:eventId/rate', async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user._id;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const Model = typeToModel[eventType];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has attended the event (you'll need to implement this logic)
    const hasAttended = await checkUserAttendance(userId, eventId, eventType);
    if (!hasAttended) {
      return res.status(403).json({ message: 'You can only rate events you have attended' });
    }

    // Check if user already rated this event
    const existingRatingIndex = event.ratings.findIndex(r => r.userId.toString() === userId.toString());
    
    if (existingRatingIndex > -1) {
      // Update existing rating
      event.ratings[existingRatingIndex].rating = rating;
      event.ratings[existingRatingIndex].comment = comment;
      event.ratings[existingRatingIndex].createdAt = new Date();
    } else {
      // Add new rating
      event.ratings.push({
        userId,
        rating,
        comment,
        createdAt: new Date()
      });
    }

    // Recalculate average rating
    const totalRatings = event.ratings.length;
    const sumRatings = event.ratings.reduce((sum, r) => sum + r.rating, 0);
    event.averageRating = totalRatings > 0 ? sumRatings / totalRatings : 0;
    event.totalRatings = totalRatings;

    await event.save();

    res.json({
      message: existingRatingIndex > -1 ? 'Rating updated successfully' : 'Rating added successfully',
      averageRating: event.averageRating,
      totalRatings: event.totalRatings
    });

  } catch (error) {
    console.error('Error rating event:', error);
    res.status(500).json({ message: 'Server error rating event', error: error.message });
  }
});

// Add comment to an event
router.post('/:eventType/:eventId/comment', async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { comment } = req.body;
    const userId = req.user._id;

    if (!comment || comment.trim().length === 0) {
      return res.status(400).json({ message: 'Comment cannot be empty' });
    }

    const Model = typeToModel[eventType];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has attended the event
    const hasAttended = await checkUserAttendance(userId, eventId, eventType);
    if (!hasAttended) {
      return res.status(403).json({ message: 'You can only comment on events you have attended' });
    }

    // Add comment
    if (!event.comments) {
      event.comments = [];
    }

    event.comments.push({
      userId,
      comment: comment.trim(),
      createdAt: new Date()
    });

    await event.save();

    res.json({
      message: 'Comment added successfully',
      comment: {
        userId,
        comment: comment.trim(),
        createdAt: new Date()
      }
    });

  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ message: 'Server error adding comment', error: error.message });
  }
});

// Get event ratings and comments
router.get('/:eventType/:eventId/reviews', async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    const Model = typeToModel[eventType];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const event = await Model.findById(eventId)
      .populate('ratings.userId', 'firstName lastName email')
      .populate('comments.userId', 'firstName lastName email');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Format response
    const ratings = event.ratings.map(r => ({
      _id: r._id,
      user: {
        _id: r.userId._id,
        firstName: r.userId.firstName,
        lastName: r.userId.lastName,
        email: r.userId.email
      },
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt
    }));

    const comments = event.comments ? event.comments.map(c => ({
      _id: c._id,
      user: {
        _id: c.userId._id,
        firstName: c.userId.firstName,
        lastName: c.userId.lastName,
        email: c.userId.email
      },
      comment: c.comment,
      createdAt: c.createdAt
    })) : [];

    res.json({
      event: {
        _id: event._id,
        name: event.name,
        type: eventType,
        averageRating: event.averageRating || 0,
        totalRatings: event.totalRatings || 0,
        totalComments: comments.length
      },
      ratings,
      comments
    });

  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ message: 'Server error fetching reviews', error: error.message });
  }
});

// Get user's rating for an event
router.get('/:eventType/:eventId/my-rating', async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const userId = req.user._id;

    const Model = typeToModel[eventType];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const event = await Model.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const userRating = event.ratings.find(r => r.userId.toString() === userId.toString());

    res.json({
      hasRated: !!userRating,
      rating: userRating || null
    });

  } catch (error) {
    console.error('Error fetching user rating:', error);
    res.status(500).json({ message: 'Server error fetching user rating', error: error.message });
  }
});

// Helper function to check if user attended an event
async function checkUserAttendance(userId, eventId, eventType) {
  try {
    // This is a simplified implementation - you'll need to adjust based on your registration/attendance system
    const Model = typeToModel[eventType];
    const event = await Model.findById(eventId);
    
    if (!event) return false;

    // Check different attendance fields based on event type
    switch (eventType) {
      case 'bazaar':
        return event.attendees && event.attendees.includes(userId.toString());
      case 'trip':
        return event.participants && event.participants.includes(userId.toString());
      case 'workshop':
        return event.registeredUsers && event.registeredUsers.includes(userId.toString());
      case 'conference':
        return event.attendees && event.attendees.includes(userId.toString());
      default:
        return false;
    }
  } catch (error) {
    console.error('Error checking attendance:', error);
    return false;
  }
}

module.exports = router;