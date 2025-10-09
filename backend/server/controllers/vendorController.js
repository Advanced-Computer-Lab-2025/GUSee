const Bazaar = require('../models/Bazaar');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');

// List upcoming bazaars for vendors
// Upcoming: startDate >= now and not deleted, ordered by soonest
exports.getUpcomingBazaars = async (req, res) => {
  try {
    const now = new Date();
    const bazaars = await Bazaar.find({
      deleted: { $ne: true },
      startDate: { $gte: now }
    })
    .sort({ startDate: 1 })
    .lean();

    return res.status(200).json({ count: bazaars.length, results: bazaars });
  } catch (err) {
    console.error('Vendor getUpcomingBazaars error:', err);
    return res.status(500).json({ message: 'Server error fetching upcoming bazaars' });
  }
};

// Apply to a bazaar as a vendor
exports.applyToBazaar = async (req, res) => {
  try {
    const { id } = req.params; // bazaar id
    const { attendees, boothSize } = req.body;

    if (!['2x2', '4x4'].includes(boothSize)) {
      return res.status(400).json({ message: 'Invalid booth size. Must be 2x2 or 4x4.' });
    }

    if (!Array.isArray(attendees) || attendees.length === 0 || attendees.length > 5) {
      return res.status(400).json({ message: 'Provide 1 to 5 attendees with name and email.' });
    }

    const bazaar = await Bazaar.findById(id);
    if (!bazaar) return res.status(404).json({ message: 'Bazaar not found' });

    // Ensure bazaar is upcoming or ongoing but not past
    const now = new Date();
    if (new Date(bazaar.endDate) < now) {
      return res.status(400).json({ message: 'Bazaar already ended' });
    }

    // Prevent duplicate application by same vendor for same bazaar
    const existing = await BazaarApplication.findOne({ bazaarId: bazaar._id, vendorId: req.user._id });
    if (existing) {
      return res.status(400).json({ message: 'You have already applied to this bazaar.' });
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanedAttendees = attendees.map(a => ({ name: String(a.name || '').trim(), email: String(a.email || '').trim().toLowerCase() }))
      .filter(a => a.name && a.email && emailRe.test(a.email));

    if (cleanedAttendees.length !== attendees.length) {
      return res.status(400).json({ message: 'All attendees must have valid name and email.' });
    }

    const app = new BazaarApplication({
      bazaarId: bazaar._id,
      vendorId: req.user._id,
      boothSize,
      attendees: cleanedAttendees,
    });
    await app.save();

    return res.status(201).json({ message: 'Application submitted', applicationId: app._id });
  } catch (err) {
    console.error('Vendor applyToBazaar error:', err);
    return res.status(500).json({ message: 'Server error submitting application' });
  }
};

// Apply for a standalone booth in the platform
exports.applyForBooth = async (req, res) => {
  try {
    const { attendees, boothSize, durationWeeks, boothLocation } = req.body;

    if (!['2x2', '4x4'].includes(boothSize)) {
      return res.status(400).json({ message: 'Invalid booth size. Must be 2x2 or 4x4.' });
    }
    if (![1,2,3,4].includes(Number(durationWeeks))) {
      return res.status(400).json({ message: 'Invalid duration. Must be 1-4 weeks.' });
    }
    if (!boothLocation || String(boothLocation).trim().length === 0) {
      return res.status(400).json({ message: 'Booth location is required.' });
    }
    if (!Array.isArray(attendees) || attendees.length === 0 || attendees.length > 5) {
      return res.status(400).json({ message: 'Provide 1 to 5 attendees with name and email.' });
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanedAttendees = attendees
      .map(a => ({ name: String(a.name || '').trim(), email: String(a.email || '').trim().toLowerCase() }))
      .filter(a => a.name && a.email && emailRe.test(a.email));
    if (cleanedAttendees.length !== attendees.length) {
      return res.status(400).json({ message: 'All attendees must have valid name and email.' });
    }

    const app = new BoothApplication({
      vendorId: req.user._id,
      boothSize,
      durationWeeks: Number(durationWeeks),
      boothLocation: String(boothLocation).trim(),
      attendees: cleanedAttendees
    });
    await app.save();
    return res.status(201).json({ message: 'Booth application submitted', applicationId: app._id });
  } catch (err) {
    console.error('Vendor applyForBooth error:', err);
    return res.status(500).json({ message: 'Server error submitting booth application' });
  }
};


