const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const VendorBoothApplication = require('../models/VendorBoothApplication');

// Get vendor's upcoming participations (approved bazaars and booths only)
const getMyUpcomingParticipations = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const now = new Date();

    // Get approved bazaar applications with upcoming bazaars
    const bazaarApplications = await VendorBazaarApplication.find({
      vendorId: vendorId,
      status: 'approved'
    })
      .populate('bazaarId', 'name startDate endDate location description status')
      .sort({ createdAt: -1 })
      .lean();

    // Get approved booth applications with upcoming dates
    const boothApplications = await VendorBoothApplication.find({
      vendorId: vendorId,
      status: 'approved',
      startDate: { $gte: now }
    })
      .sort({ startDate: 1 })
      .lean();

    // Filter bazaar applications to only include upcoming ones
    const upcomingBazaars = bazaarApplications
      .filter(app => {
        if (!app.bazaarId) return false;
        const bazaarStartDate = new Date(app.bazaarId.startDate);
        return bazaarStartDate >= now;
      })
      .map(app => ({
        id: app._id,
        type: 'bazaar',
        bazaar: app.bazaarId ? {
          id: app.bazaarId._id,
          name: app.bazaarId.name,
          startDate: app.bazaarId.startDate,
          endDate: app.bazaarId.endDate,
          location: app.bazaarId.location,
          description: app.bazaarId.description,
          status: app.bazaarId.status
        } : null,
        boothSize: app.boothSize,
        attendees: app.attendees,
        participationFee: app.participationFee || 0,
        paymentStatus: app.paymentStatus || 'pending',
        paymentDeadline: app.paymentDeadline,
        approvedAt: app.approvedAt
      }));

    // Format booth applications
    const upcomingBooths = boothApplications.map(app => ({
      id: app._id,
      type: 'booth',
      boothSize: app.boothSize,
      duration: app.duration,
      location: app.location,
      locationCoordinates: app.locationCoordinates,
      startDate: app.startDate,
      endDate: app.endDate,
      attendees: app.attendees,
      participationFee: app.participationFee || 0,
      paymentStatus: app.paymentStatus || 'pending',
      paymentDeadline: app.paymentDeadline,
      approvedAt: app.approvedAt
    }));

    // Combine and sort by start date
    const allParticipations = [...upcomingBazaars, ...upcomingBooths].sort((a, b) => {
      const dateA = a.type === 'bazaar' ? new Date(a.bazaar.startDate) : new Date(a.startDate);
      const dateB = b.type === 'bazaar' ? new Date(b.bazaar.startDate) : new Date(b.startDate);
      return dateA - dateB;
    });

    res.status(200).json({
      success: true,
      participations: allParticipations,
      bazaars: upcomingBazaars.length,
      booths: upcomingBooths.length,
      total: allParticipations.length
    });

  } catch (err) {
    console.error('Error fetching vendor participations:', err);
    res.status(500).json({ message: 'Server error fetching participations' });
  }
};

// Get vendor's pending/rejected requests for upcoming bazaars and booths
const getMyRequests = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const now = new Date();

    // Get pending/rejected bazaar applications with upcoming bazaars
    const bazaarApplications = await VendorBazaarApplication.find({
      vendorId: vendorId,
      status: { $in: ['pending', 'rejected'] }
    })
      .populate('bazaarId', 'name startDate endDate location description status')
      .sort({ createdAt: -1 })
      .lean();

    // Get pending/rejected booth applications with upcoming dates
    const boothApplications = await VendorBoothApplication.find({
      vendorId: vendorId,
      status: { $in: ['pending', 'rejected'] },
      startDate: { $gte: now }
    })
      .sort({ createdAt: -1 })
      .lean();

    // Filter bazaar applications to only include upcoming ones
    const upcomingBazaarRequests = bazaarApplications
      .filter(app => {
        if (!app.bazaarId) return false;
        const bazaarStartDate = new Date(app.bazaarId.startDate);
        return bazaarStartDate >= now;
      })
      .map(app => ({
        id: app._id,
        type: 'bazaar',
        bazaar: app.bazaarId ? {
          id: app.bazaarId._id,
          name: app.bazaarId.name,
          startDate: app.bazaarId.startDate,
          endDate: app.bazaarId.endDate,
          location: app.bazaarId.location,
          description: app.bazaarId.description,
          status: app.bazaarId.status
        } : null,
        boothSize: app.boothSize,
        attendees: app.attendees,
        status: app.status,
        rejectionReason: app.rejectionReason,
        rejectedAt: app.rejectedAt,
        createdAt: app.createdAt
      }));

    // Format booth applications
    const upcomingBoothRequests = boothApplications.map(app => ({
      id: app._id,
      type: 'booth',
      boothSize: app.boothSize,
      duration: app.duration,
      location: app.location,
      locationCoordinates: app.locationCoordinates,
      startDate: app.startDate,
      endDate: app.endDate,
      attendees: app.attendees,
      status: app.status,
      rejectionReason: app.rejectionReason,
      rejectedAt: app.rejectedAt,
      createdAt: app.createdAt
    }));

    // Combine and sort by creation date (most recent first)
    const allRequests = [...upcomingBazaarRequests, ...upcomingBoothRequests].sort((a, b) => {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    res.status(200).json({
      success: true,
      requests: allRequests,
      bazaars: upcomingBazaarRequests.length,
      booths: upcomingBoothRequests.length,
      total: allRequests.length
    });

  } catch (err) {
    console.error('Error fetching vendor requests:', err);
    res.status(500).json({ message: 'Server error fetching requests' });
  }
};

// Get vendor's all applications (bazaars and booths - all statuses)
const getAllMyApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Get all bazaar applications
    const bazaarApplications = await VendorBazaarApplication.find({ vendorId })
      .populate('bazaarId', 'name startDate endDate location description status')
      .sort({ createdAt: -1 })
      .lean();

    // Get all booth applications
    const boothApplications = await VendorBoothApplication.find({ vendorId })
      .sort({ createdAt: -1 })
      .lean();

    // Format bazaar applications
    const formattedBazaarApps = bazaarApplications.map(app => ({
      id: app._id,
      type: 'bazaar',
      bazaar: app.bazaarId ? {
        id: app.bazaarId._id,
        name: app.bazaarId.name,
        startDate: app.bazaarId.startDate,
        endDate: app.bazaarId.endDate,
        location: app.bazaarId.location,
        description: app.bazaarId.description,
        status: app.bazaarId.status
      } : null,
      boothSize: app.boothSize,
      attendees: app.attendees,
      status: app.status,
      participationFee: app.participationFee || 0,
      paymentStatus: app.paymentStatus || 'pending',
      paymentDeadline: app.paymentDeadline,
      approvedAt: app.approvedAt,
      rejectedAt: app.rejectedAt,
      rejectionReason: app.rejectionReason,
      createdAt: app.createdAt
    }));

    // Format booth applications
    const formattedBoothApps = boothApplications.map(app => ({
      id: app._id,
      type: 'booth',
      boothSize: app.boothSize,
      duration: app.duration,
      location: app.location,
      locationCoordinates: app.locationCoordinates,
      startDate: app.startDate,
      endDate: app.endDate,
      attendees: app.attendees,
      status: app.status,
      participationFee: app.participationFee || 0,
      paymentStatus: app.paymentStatus || 'pending',
      paymentDeadline: app.paymentDeadline,
      approvedAt: app.approvedAt,
      rejectedAt: app.rejectedAt,
      rejectionReason: app.rejectionReason,
      createdAt: app.createdAt
    }));

    // Combine and sort by creation date (most recent first)
    const allApplications = [...formattedBazaarApps, ...formattedBoothApps].sort((a, b) => {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    res.status(200).json({
      success: true,
      applications: allApplications,
      bazaars: formattedBazaarApps.length,
      booths: formattedBoothApps.length,
      total: allApplications.length
    });

  } catch (err) {
    console.error('Error fetching all applications:', err);
    res.status(500).json({ message: 'Server error fetching applications' });
  }
};

module.exports = {
  getMyUpcomingParticipations,
  getMyRequests,
  getAllMyApplications
};

