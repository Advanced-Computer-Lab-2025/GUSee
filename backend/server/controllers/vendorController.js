const Bazaar = require('../models/Bazaar');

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


