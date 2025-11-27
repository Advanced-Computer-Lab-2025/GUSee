const Bazaar = require('../models/Bazaar');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
// controllers/vendorController.js
// very rough test snippet
// backend/server/controllers/vendorController.js
// server/controllers/vendorController.js
// backend/server/controllers/vendorController.js
const Vendor = require('../models/Vendor');

// GET /api/vendor - Get all vendors (for Event Office to create polls)
exports.getAllVendors = async (req, res) => {
  try {
    const vendors = await Vendor.find({})
      .select('_id companyName email status createdAt logo')
      .lean();
    
    res.json({ vendors });
  } catch (err) {
    console.error('getAllVendors error:', err);
    res.status(500).json({ message: 'Failed to load vendors' });
  }
};

// Upload or update vendor tax card
exports.uploadTaxCard = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { taxCard } = req.body;
    if (!taxCard || typeof taxCard !== 'string') {
      return res.status(400).json({ message: 'Tax card image (base64 string) is required' });
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) return res.status(404).json({ message: 'Vendor not found' });

    vendor.taxCard = taxCard;
    await vendor.save();

    res.status(200).json({ message: 'Tax card uploaded successfully' });
  } catch (error) {
    console.error('Error uploading tax card:', error);
    res.status(500).json({ message: 'Server error uploading tax card' });
  }
};

// Upload or update vendor logo
exports.uploadLogo = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { logo } = req.body;
    if (!logo || typeof logo !== 'string') {
      return res.status(400).json({ message: 'Logo image (base64 string) is required' });
    }

    const vendor = await Vendor.findById(vendorId);
    if (!vendor) return res.status(404).json({ message: 'Vendor not found' });

    vendor.logo = logo;
    await vendor.save();

    res.status(200).json({ message: 'Logo uploaded successfully' });
  } catch (error) {
    console.error('Error uploading logo:', error);
    res.status(500).json({ message: 'Server error uploading logo' });
  }
};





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
      return res.status(400).json({ message: 'Provide 1 to 5 attendees with name, email, and ID image.' });
    }

    const bazaar = await Bazaar.findById(id);
    if (!bazaar) return res.status(404).json({ message: 'Bazaar not found' });

    // Ensure bazaar is upcoming or ongoing but not past
    const now = new Date();
    if (new Date(bazaar.endDate) < now) {
      return res.status(400).json({ message: 'Bazaar already ended' });
    }

    // Prevent duplicate application by same vendor for same bazaar (exclude cancelled applications)
    const existing = await BazaarApplication.findOne({ 
      bazaarId: bazaar._id, 
      vendorId: req.user._id,
      $or: [
        { cancelled: { $ne: true } },
        { cancelled: { $exists: false } }
      ]
    });
    
    console.log('🔍 [applyToBazaar] Checking for existing application:', {
      bazaarId: bazaar._id,
      vendorId: req.user._id,
      found: existing ? 'YES' : 'NO',
      existingStatus: existing?.status,
      existingCancelled: existing?.cancelled
    });
    
    if (existing && !existing.cancelled) {
      return res.status(400).json({ message: 'You have already applied to this bazaar.' });
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanedAttendees = attendees.map(a => {
      const name = String(a.name || '').trim();
      const email = String(a.email || '').trim().toLowerCase();
      const idImage = String(a.idImage || '').trim();
      
      // Validate base64 image format (should start with data:image/;base64,)
      if (!idImage || !idImage.startsWith('data:image/')) {
        return null;
      }
      
      if (!name || !email || !emailRe.test(email)) {
        return null;
      }
      
      return { name, email, idImage };
    }).filter(a => a !== null);

    if (cleanedAttendees.length !== attendees.length) {
      return res.status(400).json({ message: 'All attendees must have valid name, email, and ID image.' });
    }

    const app = new BazaarApplication({
      bazaarId: bazaar._id,
      vendorId: req.user._id,
      boothSize,
      attendees: cleanedAttendees,
    });
    await app.save();

    // Requirement 74: Notify Events Office/Admin about pending vendor request
    try {
      const notificationController = require('./notificationController');
      const User = require('../models/User');
      const Vendor = require('../models/Vendor');
      
      const vendor = await Vendor.findById(req.user._id);
      const eventOfficeAndAdmin = await User.find({
        role: { $in: ['event_office', 'admin'] },
        status: 'active'
      }).select('_id');
      
      if (eventOfficeAndAdmin.length > 0) {
        const userIds = eventOfficeAndAdmin.map(user => user._id);
        await notificationController.createNotificationsForUsers(
          userIds,
          'vendor_application_pending',
          'New Vendor Application',
          `Vendor "${vendor?.companyName || 'Unknown'}" has submitted a bazaar application for "${bazaar.name}"`,
          'vendorApplication',
          app._id.toString(),
          { vendorName: vendor?.companyName, bazaarName: bazaar.name, applicationType: 'bazaar' }
        );
      }
    } catch (notifError) {
      console.error('Error sending vendor application notification:', notifError);
      // Don't fail the request if notification fails
    }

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
      return res.status(400).json({ message: 'Provide 1 to 5 attendees with name, email, and ID image.' });
    }

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanedAttendees = attendees
      .map(a => {
        const name = String(a.name || '').trim();
        const email = String(a.email || '').trim().toLowerCase();
        const idImage = String(a.idImage || '').trim();
        
        // Validate base64 image format (should start with data:image/;base64,)
        if (!idImage || !idImage.startsWith('data:image/')) {
          return null;
        }
        
        if (!name || !email || !emailRe.test(email)) {
          return null;
        }
        
        return { name, email, idImage };
      })
      .filter(a => a !== null);
    if (cleanedAttendees.length !== attendees.length) {
      return res.status(400).json({ message: 'All attendees must have valid name, email, and ID image.' });
    }

    const app = new BoothApplication({
      vendorId: req.user._id,
      boothSize,
      durationWeeks: Number(durationWeeks),
      boothLocation: String(boothLocation).trim(),
      attendees: cleanedAttendees
    });
    await app.save();

    // Requirement 74: Notify Events Office/Admin about pending vendor request
    try {
      const notificationController = require('./notificationController');
      const User = require('../models/User');
      const Vendor = require('../models/Vendor');
      
      const vendor = await Vendor.findById(req.user._id);
      const eventOfficeAndAdmin = await User.find({
        role: { $in: ['event_office', 'admin'] },
        status: 'active'
      }).select('_id');
      
      if (eventOfficeAndAdmin.length > 0) {
        const userIds = eventOfficeAndAdmin.map(user => user._id);
        await notificationController.createNotificationsForUsers(
          userIds,
          'vendor_application_pending',
          'New Vendor Booth Application',
          `Vendor "${vendor?.companyName || 'Unknown'}" has submitted a booth application`,
          'vendorApplication',
          app._id.toString(),
          { vendorName: vendor?.companyName, applicationType: 'booth' }
        );
      }
    } catch (notifError) {
      console.error('Error sending vendor application notification:', notifError);
      // Don't fail the request if notification fails
    }

    return res.status(201).json({ message: 'Booth application submitted', applicationId: app._id });
  } catch (err) {
    console.error('Vendor applyForBooth error:', err);
    return res.status(500).json({ message: 'Server error submitting booth application' });
  }
};

// Get vendor's accepted applications (bazaars and booths)
exports.getMyAcceptedApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Get accepted bazaar applications with bazaar details (exclude cancelled)
    const bazaarApplications = await BazaarApplication.find({
      vendorId: vendorId,
      status: 'approved',
      cancelled: { $ne: true }
    })
    .populate('bazaarId', 'name location startDate endDate description')
    .sort({ createdAt: -1 })
    .lean();

    // Get accepted booth applications (exclude cancelled)
    const boothApplications = await BoothApplication.find({
      vendorId: vendorId,
      status: 'approved',
      cancelled: { $ne: true }
    })
    .sort({ createdAt: -1 })
    .lean();

    // Format the response
    const formattedBazaarApps = bazaarApplications.map(app => ({
      id: app._id,
      type: 'bazaar',
      bazaarName: app.bazaarId?.name || 'Unknown Bazaar',
      location: app.bazaarId?.location || 'TBD',
      startDate: app.bazaarId?.startDate,
      endDate: app.bazaarId?.endDate,
      description: app.bazaarId?.description,
      boothSize: app.boothSize,
      attendees: app.attendees,
      status: app.status,
      appliedAt: app.createdAt,
      approvedAt: app.updatedAt,
      participationFee: app.participationFee || 0,
      paymentDeadline: app.paymentDeadline,
      paymentStatus: app.paymentStatus || 'pending',
      paymentId: app.paymentId
    }));

    const formattedBoothApps = boothApplications.map(app => ({
      id: app._id,
      type: 'booth',
      boothSize: app.boothSize,
      durationWeeks: app.durationWeeks,
      boothLocation: app.boothLocation,
      attendees: app.attendees,
      status: app.status,
      appliedAt: app.createdAt,
      approvedAt: app.updatedAt,
      participationFee: app.participationFee || 0,
      paymentDeadline: app.paymentDeadline,
      paymentStatus: app.paymentStatus || 'pending',
      paymentId: app.paymentId
    }));

    const allApplications = [...formattedBazaarApps, ...formattedBoothApps]
      .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

    return res.status(200).json({
      message: 'Accepted applications retrieved successfully',
      count: allApplications.length,
      applications: allApplications
    });

  } catch (err) {
    console.error('Vendor getMyAcceptedApplications error:', err);
    return res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Get vendor's all applications (pending, approved, rejected)
exports.getAllMyApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Get all bazaar applications with bazaar details (exclude cancelled)
    const bazaarApplications = await BazaarApplication.find({
      vendorId: vendorId,
      cancelled: { $ne: true } // Exclude cancelled applications
    })
    .populate('bazaarId', 'name location startDate endDate description')
    .sort({ createdAt: -1 })
    .lean();

    // Get all booth applications (exclude cancelled)
    const boothApplications = await BoothApplication.find({
      vendorId: vendorId,
      cancelled: { $ne: true } // Exclude cancelled applications
    })
    .sort({ createdAt: -1 })
    .lean();

    // Get all loyalty applications (exclude cancelled)
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    const loyaltyApplications = await VendorLoyaltyApplication.find({
      vendorId: vendorId,
      cancelled: { $ne: true } // Exclude cancelled applications
    })
    .sort({ createdAt: -1 })
    .lean();

    // Format the response
    const formattedBazaarApps = bazaarApplications.map(app => ({
      id: app._id,
      type: 'bazaar',
      bazaarId: app.bazaarId?._id || app.bazaarId || null, // Include bazaarId for matching
      bazaarName: app.bazaarId?.name || 'Unknown Bazaar',
      location: app.bazaarId?.location || 'TBD',
      startDate: app.bazaarId?.startDate,
      endDate: app.bazaarId?.endDate,
      description: app.bazaarId?.description,
      boothSize: app.boothSize,
      attendees: app.attendees,
      status: app.status,
      appliedAt: app.createdAt,
      reviewedAt: app.updatedAt,
      rejectionReason: app.rejectionReason || null,
      participationFee: app.participationFee || 0,
      paymentDeadline: app.paymentDeadline,
      paymentStatus: app.paymentStatus || 'pending',
      paymentId: app.paymentId
    }));

    const formattedBoothApps = boothApplications.map(app => ({
      id: app._id,
      type: 'booth',
      boothSize: app.boothSize,
      durationWeeks: app.durationWeeks,
      boothLocation: app.boothLocation,
      attendees: app.attendees,
      status: app.status,
      appliedAt: app.createdAt,
      reviewedAt: app.updatedAt,
      rejectionReason: app.rejectionReason || null,
      participationFee: app.participationFee || 0,
      paymentDeadline: app.paymentDeadline,
      paymentStatus: app.paymentStatus || 'pending',
      paymentId: app.paymentId
    }));

    const formattedLoyaltyApps = loyaltyApplications.map(app => ({
      id: app._id,
      type: 'loyalty',
      bazaarName: 'GUC Loyalty Program',
      discountRate: app.discountRate,
      promoCode: app.promoCode,
      termsAndConditions: app.termsAndConditions,
      status: app.status,
      appliedAt: app.createdAt,
      reviewedAt: app.reviewedAt || app.updatedAt,
      rejectionReason: app.rejectionReason || null
    }));

    const allApplications = [...formattedBazaarApps, ...formattedBoothApps, ...formattedLoyaltyApps]
      .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

    // Group by status for easier filtering
    const applicationsByStatus = {
      pending: allApplications.filter(app => app.status === 'pending'),
      approved: allApplications.filter(app => app.status === 'approved'),
      rejected: allApplications.filter(app => app.status === 'rejected')
    };

    return res.status(200).json({
      message: 'All applications retrieved successfully',
      count: allApplications.length,
      applications: allApplications,
      bazaarApplications: formattedBazaarApps,
      boothApplications: formattedBoothApps,
      loyaltyApplications: formattedLoyaltyApps,
      byStatus: applicationsByStatus
    });

  } catch (err) {
    console.error('Vendor getAllMyApplications error:', err);
    return res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Cancel bazaar application (only if not paid)
exports.cancelBazaarApplication = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { applicationId } = req.params;

    const application = await BazaarApplication.findOne({
      _id: applicationId,
      vendorId: vendorId
    });

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    // Check if payment has been completed
    if (application.paymentStatus === 'completed') {
      return res.status(400).json({ 
        message: 'Cannot cancel application. Payment has already been completed.' 
      });
    }

    // Check if application is already rejected or cancelled
    if (application.status === 'rejected') {
      return res.status(400).json({ message: 'Application is already rejected' });
    }

    if (application.cancelled) {
      return res.status(400).json({ message: 'Application is already cancelled' });
    }

    // Mark as cancelled instead of deleting
    application.cancelled = true;
    application.cancelledAt = new Date();
    await application.save();

    return res.status(200).json({ 
      message: 'Bazaar application cancelled successfully' 
    });

  } catch (err) {
    console.error('Vendor cancelBazaarApplication error:', err);
    return res.status(500).json({ message: 'Server error cancelling application' });
  }
};

// Cancel booth application (only if not paid)
exports.cancelBoothApplication = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { applicationId } = req.params;

    const application = await BoothApplication.findOne({
      _id: applicationId,
      vendorId: vendorId
    });

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    // Check if payment has been completed
    if (application.paymentStatus === 'completed') {
      return res.status(400).json({ 
        message: 'Cannot cancel application. Payment has already been completed.' 
      });
    }

    // Check if application is already rejected or cancelled
    if (application.status === 'rejected') {
      return res.status(400).json({ message: 'Application is already rejected' });
    }

    if (application.cancelled) {
      return res.status(400).json({ message: 'Application is already cancelled' });
    }

    // Mark as cancelled instead of deleting
    application.cancelled = true;
    application.cancelledAt = new Date();
    await application.save();

    return res.status(200).json({ 
      message: 'Booth application cancelled successfully' 
    });

  } catch (err) {
    console.error('Vendor cancelBoothApplication error:', err);
    return res.status(500).json({ message: 'Server error cancelling application' });
  }
};

// Apply to GUC Loyalty Program
exports.applyToLoyaltyProgram = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { discountRate, promoCode, termsAndConditions } = req.body;

    // Validation
    if (!discountRate || discountRate < 0 || discountRate > 100) {
      return res.status(400).json({ message: 'Discount rate must be between 0 and 100' });
    }

    if (!promoCode || promoCode.trim().length === 0) {
      return res.status(400).json({ message: 'Promo code is required' });
    }

    if (!termsAndConditions || termsAndConditions.trim().length === 0) {
      return res.status(400).json({ message: 'Terms and conditions are required' });
    }

    // Check if vendor already has a pending or approved application (not cancelled)
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    const existingApplication = await VendorLoyaltyApplication.findOne({
      vendorId: vendorId,
      status: { $in: ['pending', 'approved'] },
      cancelled: { $ne: true }
    });

    if (existingApplication) {
      return res.status(400).json({ 
        message: existingApplication.status === 'approved' 
          ? 'You already have an approved loyalty program application' 
          : 'You already have a pending loyalty program application' 
      });
    }

    // Create new application - automatically approved
    const application = new VendorLoyaltyApplication({
      vendorId: vendorId,
      discountRate: Number(discountRate),
      promoCode: promoCode.trim().toUpperCase(),
      termsAndConditions: termsAndConditions.trim(),
      status: 'approved' // Auto-approve vendor applications
    });

    await application.save();

    // Automatically create LoyaltyPartner entry so it appears immediately
    const LoyaltyPartner = require('../models/LoyaltyPartner');
    const Vendor = require('../models/Vendor');
    
    const vendor = await Vendor.findById(vendorId);
    
    if (vendor) {
      // Check if partner already exists for this vendor
      const existingPartner = await LoyaltyPartner.findOne({
        vendorId: vendorId,
        isActive: true
      });

      if (!existingPartner) {
        // Create new partner
        const partner = new LoyaltyPartner({
          name: vendor.companyName,
          description: `Loyalty partner offering ${application.discountRate}% discount with promo code: ${application.promoCode}`,
          category: 'other',
          discount: `${application.discountRate}%`,
          promoCode: application.promoCode,
          location: 'GUC Campus',
          contactInfo: {
            email: vendor.email
          },
          terms: application.termsAndConditions,
          addedBy: vendorId, // Vendor themselves
          isActive: true,
          vendorId: vendorId,
          vendorLoyaltyApplicationId: application._id
        });

        await partner.save();
      } else {
        // Update existing partner with new application details
        existingPartner.discount = `${application.discountRate}%`;
        existingPartner.promoCode = application.promoCode;
        existingPartner.terms = application.termsAndConditions;
        existingPartner.description = `Loyalty partner offering ${application.discountRate}% discount with promo code: ${application.promoCode}`;
        existingPartner.vendorLoyaltyApplicationId = application._id;
        existingPartner.isActive = true;
        await existingPartner.save();
      }
    }

    return res.status(201).json({ 
      message: 'Loyalty program application submitted successfully', 
      applicationId: application._id 
    });

  } catch (err) {
    console.error('Vendor applyToLoyaltyProgram error:', err);
    return res.status(500).json({ message: 'Server error submitting loyalty program application' });
  }
};

// Get vendor's loyalty program application status
exports.getMyLoyaltyApplication = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    
    const application = await VendorLoyaltyApplication.findOne({ vendorId: vendorId })
      .sort({ createdAt: -1 })
      .lean();

    if (!application) {
      return res.status(200).json({ 
        message: 'No loyalty program application found',
        application: null 
      });
    }

    return res.status(200).json({ 
      message: 'Loyalty program application retrieved successfully',
      application 
    });

  } catch (err) {
    console.error('Vendor getMyLoyaltyApplication error:', err);
    return res.status(500).json({ message: 'Server error fetching loyalty program application' });
  }
};

// Cancel loyalty program participation (pending or approved)
exports.cancelLoyaltyParticipation = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    const LoyaltyPartner = require('../models/LoyaltyPartner');
    
    const application = await VendorLoyaltyApplication.findOne({
      vendorId: vendorId,
      status: { $in: ['pending', 'approved'] },
      cancelled: { $ne: true }
    });

    if (!application) {
      return res.status(404).json({ 
        message: 'No active loyalty program application found' 
      });
    }

    // Check if already cancelled
    if (application.cancelled) {
      return res.status(400).json({ 
        message: 'Loyalty program application is already cancelled' 
      });
    }

    // Mark as cancelled
    application.cancelled = true;
    application.cancelledAt = new Date();
    await application.save();

    // Deactivate corresponding LoyaltyPartner if it exists
    const partner = await LoyaltyPartner.findOne({
      $or: [
        { vendorLoyaltyApplicationId: application._id },
        { vendorId: vendorId, isActive: true }
      ]
    });

    if (partner) {
      partner.isActive = false;
      await partner.save();
    }

    return res.status(200).json({ 
      message: 'Loyalty program application cancelled successfully' 
    });

  } catch (err) {
    console.error('Vendor cancelLoyaltyParticipation error:', err);
    return res.status(500).json({ message: 'Server error cancelling loyalty program application' });
  }
};


