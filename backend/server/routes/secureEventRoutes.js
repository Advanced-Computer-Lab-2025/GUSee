const express = require('express');
const { getUpcoming, searchEvents } = require('../controllers/publicEventController');
const requireLogin = require('../middleware/requireLogin'); // session-based middleware you added
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');

const router = express.Router();
// Protect everything, but allow dummy admin reads without login
router.use((req, res, next) => {
  const isDummyAdmin = (req.query?.dummy || '') === '1' && req.path.startsWith('/admin');
  if (isDummyAdmin) return next();
  return requireLogin(req, res, next);
});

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

module.exports = router;
