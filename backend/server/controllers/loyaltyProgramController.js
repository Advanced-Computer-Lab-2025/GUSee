const LoyaltyPartner = require('../models/LoyaltyPartner');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');
const mongoose = require('mongoose');

/**
 * Apply to participate in GUC loyalty program (Vendor)
 */
const applyToLoyaltyProgram = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { discountRate, promoCode, termsAndConditions } = req.body;

    // Validate required fields
    if (!discountRate || !promoCode || !termsAndConditions) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required: discountRate, promoCode, termsAndConditions'
      });
    }

    // Validate discount rate
    const discountRateNum = parseFloat(discountRate);
    if (isNaN(discountRateNum) || discountRateNum < 0 || discountRateNum > 100) {
      return res.status(400).json({
        success: false,
        message: 'Discount rate must be a number between 0 and 100'
      });
    }

    // Validate promo code format
    if (promoCode.length < 3 || promoCode.length > 20) {
      return res.status(400).json({
        success: false,
        message: 'Promo code must be between 3 and 20 characters'
      });
    }

    // Check if vendor exists
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: 'Vendor not found'
      });
    }

    // Check if vendor already has an active loyalty program participation
    const existingPartner = await LoyaltyPartner.findOne({
      vendorId: vendorId,
      status: { $in: ['active', 'inactive'] }
    });

    if (existingPartner) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active loyalty program participation. Please cancel it first if you want to apply again.'
      });
    }

    // Check if promo code is already taken
    const promoCodeExists = await LoyaltyPartner.findOne({
      promoCode: promoCode.toUpperCase(),
      status: 'active'
    });

    if (promoCodeExists) {
      return res.status(400).json({
        success: false,
        message: 'This promo code is already in use. Please choose a different one.'
      });
    }

    // Create loyalty partner application
    const loyaltyPartner = new LoyaltyPartner({
      vendorId: vendorId,
      name: vendor.companyName,
      discountRate: discountRateNum,
      promoCode: promoCode.toUpperCase(),
      termsAndConditions: termsAndConditions.trim(),
      status: 'active', // Automatically active upon application
      category: 'other' // Default category
    });

    await loyaltyPartner.save();

    // Send notification to Event Office/Admin
    try {
      await sendNotificationsToUsers(
        ['event_office', 'admin'],
        'new_loyalty_partner',
        'New Loyalty Program Partner',
        `${vendor.companyName} has applied to join the GUC loyalty program with promo code: ${promoCode.toUpperCase()}`,
        'loyalty_partner',
        loyaltyPartner._id
      );
    } catch (notifErr) {
      console.error('Error sending loyalty program notification:', notifErr);
      // Don't fail the application if notification fails
    }

    console.log(`✅ Loyalty program application submitted: ${vendor.companyName}`);

    res.status(201).json({
      success: true,
      message: 'Loyalty program application submitted successfully',
      loyaltyPartner: {
        id: loyaltyPartner._id,
        name: loyaltyPartner.name,
        discountRate: loyaltyPartner.discountRate,
        promoCode: loyaltyPartner.promoCode,
        status: loyaltyPartner.status
      }
    });

  } catch (err) {
    console.error('Error applying to loyalty program:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during loyalty program application'
    });
  }
};

/**
 * Cancel loyalty program participation (Vendor)
 */
const cancelLoyaltyProgram = async (req, res) => {
  try {
    const vendorId = req.user._id;
    const { loyaltyPartnerId } = req.params;

    // Validate loyalty partner ID
    if (!mongoose.Types.ObjectId.isValid(loyaltyPartnerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid loyalty partner ID format'
      });
    }

    // Find loyalty partner
    const loyaltyPartner = await LoyaltyPartner.findById(loyaltyPartnerId);
    if (!loyaltyPartner) {
      return res.status(404).json({
        success: false,
        message: 'Loyalty partner not found'
      });
    }

    // Verify vendor owns this loyalty partner
    if (loyaltyPartner.vendorId.toString() !== vendorId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only cancel your own loyalty program participation'
      });
    }

    // Check if already cancelled
    if (loyaltyPartner.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Loyalty program participation is already cancelled'
      });
    }

    // Cancel the participation
    loyaltyPartner.status = 'cancelled';
    loyaltyPartner.cancelledAt = new Date();
    await loyaltyPartner.save();

    console.log(`✅ Loyalty program participation cancelled: ${loyaltyPartner.name}`);

    res.status(200).json({
      success: true,
      message: 'Loyalty program participation cancelled successfully',
      loyaltyPartner: {
        id: loyaltyPartner._id,
        name: loyaltyPartner.name,
        status: loyaltyPartner.status,
        cancelledAt: loyaltyPartner.cancelledAt
      }
    });

  } catch (err) {
    console.error('Error cancelling loyalty program:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during cancellation'
    });
  }
};

/**
 * Get all active loyalty program partners (for all users)
 */
const getAllLoyaltyPartners = async (req, res) => {
  try {
    const partners = await LoyaltyPartner.find({
      status: 'active'
    })
      .populate('vendorId', 'companyName email logo')
      .sort({ createdAt: -1 })
      .lean();

    const formattedPartners = partners.map(partner => ({
      id: partner._id,
      vendor: partner.vendorId ? {
        id: partner.vendorId._id,
        companyName: partner.vendorId.companyName,
        email: partner.vendorId.email,
        logo: partner.vendorId.logo
      } : null,
      name: partner.name,
      description: partner.description,
      website: partner.website,
      logo: partner.logo,
      discount: partner.discount,
      discountRate: partner.discountRate,
      promoCode: partner.promoCode,
      termsAndConditions: partner.termsAndConditions,
      category: partner.category,
      createdAt: partner.createdAt
    }));

    res.status(200).json({
      success: true,
      partners: formattedPartners,
      total: formattedPartners.length
    });

  } catch (err) {
    console.error('Error fetching loyalty partners:', err);
    res.status(500).json({
      success: false,
      message: 'Server error fetching loyalty partners'
    });
  }
};

/**
 * Get vendor's own loyalty program participation
 */
const getMyLoyaltyProgram = async (req, res) => {
  try {
    const vendorId = req.user._id;

    const loyaltyPartner = await LoyaltyPartner.findOne({
      vendorId: vendorId
    })
      .populate('vendorId', 'companyName email')
      .lean();

    if (!loyaltyPartner) {
      return res.status(200).json({
        success: true,
        hasParticipation: false,
        message: 'No loyalty program participation found'
      });
    }

    res.status(200).json({
      success: true,
      hasParticipation: true,
      loyaltyPartner: {
        id: loyaltyPartner._id,
        name: loyaltyPartner.name,
        discountRate: loyaltyPartner.discountRate,
        promoCode: loyaltyPartner.promoCode,
        termsAndConditions: loyaltyPartner.termsAndConditions,
        status: loyaltyPartner.status,
        category: loyaltyPartner.category,
        createdAt: loyaltyPartner.createdAt,
        cancelledAt: loyaltyPartner.cancelledAt
      }
    });

  } catch (err) {
    console.error('Error fetching vendor loyalty program:', err);
    res.status(500).json({
      success: false,
      message: 'Server error fetching loyalty program'
    });
  }
};

module.exports = {
  applyToLoyaltyProgram,
  cancelLoyaltyProgram,
  getAllLoyaltyPartners,
  getMyLoyaltyProgram
};

