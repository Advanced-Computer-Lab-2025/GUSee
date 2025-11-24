const LoyaltyPartner = require('../models/LoyaltyPartner');
const User = require('../models/User');

// Create a new loyalty partner (Admin/Event Office only)
exports.createLoyaltyPartner = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      name,
      description,
      category,
      logo,
      discount,
      promoCode, 
      location,
      contactInfo,
      terms,
      validFrom,
      validUntil
    } = req.body;

    if (!name || !description || !category || !discount || !location) {
      return res.status(400).json({ 
        message: 'Name, description, category, discount, and location are required' 
      });
    }

    const partner = new LoyaltyPartner({
      name,
      description,
      category,
      logo,
      discount,
      promoCode, 
      location,
      contactInfo: contactInfo || {},
      terms: terms || '',
      validFrom: validFrom || new Date(),
      validUntil: validUntil || null,
      addedBy: userId,
      isActive: true
    });

    await partner.save();

    // Requirement 73: Notify all users about new loyalty program partner
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_loyalty_partner',
        'New Loyalty Program Partner',
        `A new loyalty program partner "${partner.name}" has been added. Check out their ${partner.discount} discount!`,
        'loyaltyPartner',
        partner._id.toString(),
        { partnerName: partner.name, discount: partner.discount }
      );
    } catch (notifError) {
      console.error('Error sending new loyalty partner notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json({
      message: 'Loyalty partner created successfully',
      partner
    });
  } catch (error) {
    console.error('Create loyalty partner error:', error);
    res.status(500).json({ message: error.message || 'Failed to create loyalty partner' });
  }
};

// Get all active loyalty partners
exports.getAllLoyaltyPartners = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 20 } = req.query;

    const query = { isActive: true };

    // Filter by category
    if (category) {
      query.category = category;
    }

    // Search by name or description
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    // Check if partner is still valid
    const now = new Date();
    query.$or = [
      { validUntil: null },
      { validUntil: { $gte: now } }
    ];

    const partners = await LoyaltyPartner.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const count = await LoyaltyPartner.countDocuments(query);

    res.json({
      partners,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      total: count
    });
  } catch (error) {
    console.error('Get loyalty partners error:', error);
    res.status(500).json({ message: error.message || 'Failed to get loyalty partners' });
  }
};

// Get loyalty partner by ID
exports.getLoyaltyPartnerById = async (req, res) => {
  try {
    const { partnerId } = req.params;

    const partner = await LoyaltyPartner.findById(partnerId).lean();

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    res.json({ partner });
  } catch (error) {
    console.error('Get loyalty partner error:', error);
    res.status(500).json({ message: error.message || 'Failed to get loyalty partner' });
  }
};

// Update loyalty partner (Admin/Event Office only)
exports.updateLoyaltyPartner = async (req, res) => {
  try {
    const { partnerId } = req.params;
    const updates = req.body;

    const partner = await LoyaltyPartner.findById(partnerId);

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    // Update fields
    const allowedUpdates = [
      'name', 'description', 'category', 'logo', 'discount', 
      'location', 'contactInfo', 'terms', 'validFrom', 'validUntil', 'isActive'
    ];

    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        partner[field] = updates[field];
      }
    });

    await partner.save();

    res.json({
      message: 'Loyalty partner updated successfully',
      partner
    });
  } catch (error) {
    console.error('Update loyalty partner error:', error);
    res.status(500).json({ message: error.message || 'Failed to update loyalty partner' });
  }
};

// Delete loyalty partner (Admin only)
exports.deleteLoyaltyPartner = async (req, res) => {
  try {
    const { partnerId } = req.params;

    const partner = await LoyaltyPartner.findByIdAndDelete(partnerId);

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    res.json({ message: 'Loyalty partner deleted successfully' });
  } catch (error) {
    console.error('Delete loyalty partner error:', error);
    res.status(500).json({ message: error.message || 'Failed to delete loyalty partner' });
  }
};

// Get loyalty partners by category
exports.getLoyaltyPartnersByCategory = async (req, res) => {
  try {
    const categories = [
      'restaurant', 'retail', 'entertainment', 'services', 
      'travel', 'fitness', 'education', 'other'
    ];

    const partnersByCategory = {};

    for (const category of categories) {
      const partners = await LoyaltyPartner.find({
        category,
        isActive: true,
        $or: [
          { validUntil: null },
          { validUntil: { $gte: new Date() } }
        ]
      })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

      partnersByCategory[category] = partners;
    }

    res.json({ partnersByCategory });
  } catch (error) {
    console.error('Get partners by category error:', error);
    res.status(500).json({ message: error.message || 'Failed to get partners by category' });
  }
};

// Toggle partner active status
exports.togglePartnerStatus = async (req, res) => {
  try {
    const { partnerId } = req.params;

    const partner = await LoyaltyPartner.findById(partnerId);

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    partner.isActive = !partner.isActive;
    await partner.save();

    res.json({
      message: `Partner ${partner.isActive ? 'activated' : 'deactivated'} successfully`,
      partner
    });
  } catch (error) {
    console.error('Toggle partner status error:', error);
    res.status(500).json({ message: error.message || 'Failed to toggle partner status' });
  }
};

// Get all vendor loyalty program applications (Admin/Event Office)
exports.getVendorLoyaltyApplications = async (req, res) => {
  try {
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    const { status } = req.query;
    
    const filter = status ? { status } : {};
    const applications = await VendorLoyaltyApplication.find(filter)
      .populate('vendorId', 'companyName email')
      .populate('reviewedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      count: applications.length,
      applications
    });
  } catch (error) {
    console.error('Get vendor loyalty applications error:', error);
    res.status(500).json({ message: error.message || 'Failed to get vendor loyalty applications' });
  }
};

// Approve vendor loyalty application (Admin/Event Office)
exports.approveVendorLoyaltyApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
    const LoyaltyPartner = require('../models/LoyaltyPartner');

    const application = await VendorLoyaltyApplication.findById(applicationId)
      .populate('vendorId', 'companyName email');
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ message: 'Application is not pending approval' });
    }

    // Update application status
    application.status = 'approved';
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    await application.save();

    // Create loyalty partner entry from approved application
    const partner = new LoyaltyPartner({
      name: application.vendorId.companyName,
      description: `Loyalty partner offering ${application.discountRate}% discount with promo code: ${application.promoCode}`,
      category: 'other', // Default category, can be updated later
      discount: `${application.discountRate}%`,
      promoCode: application.promoCode, 
      location: 'GUC Campus', // Default, can be updated
      contactInfo: {
        email: application.vendorId.email
      },
      terms: application.termsAndConditions,
      addedBy: req.user._id,
      isActive: true
    });

    await partner.save();

    // Requirement 73: Notify all users about new loyalty program partner
    try {
      const notificationController = require('./notificationController');
      await notificationController.createNotificationsForAllUsers(
        'new_loyalty_partner',
        'New Loyalty Program Partner',
        `A new loyalty program partner "${partner.name}" has been added. Check out their ${partner.discount} discount!`,
        'loyaltyPartner',
        partner._id.toString(),
        { partnerName: partner.name, discount: partner.discount }
      );
    } catch (notifError) {
      console.error('Error sending new loyalty partner notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.json({
      message: 'Vendor loyalty application approved successfully',
      application,
      partner
    });
  } catch (error) {
    console.error('Approve vendor loyalty application error:', error);
    res.status(500).json({ message: error.message || 'Failed to approve application' });
  }
};

// Reject vendor loyalty application (Admin/Event Office)
exports.rejectVendorLoyaltyApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { rejectionReason } = req.body;
    const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');

    if (!rejectionReason || rejectionReason.trim().length === 0) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const application = await VendorLoyaltyApplication.findById(applicationId);
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ message: 'Application is not pending approval' });
    }

    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();

    res.json({
      message: 'Vendor loyalty application rejected successfully',
      application
    });
  } catch (error) {
    console.error('Reject vendor loyalty application error:', error);
    res.status(500).json({ message: error.message || 'Failed to reject application' });
  }
};
