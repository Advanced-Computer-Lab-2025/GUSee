const LoyaltyPartner = require('../models/LoyaltyPartner');
const User = require('../models/User');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');
const mongoose = require('mongoose');

// Create a new loyalty partner (Admin/Event Office only)
const createLoyaltyPartner = async (req, res) => {
  try {
    const { name, description, website, logo, discount, category } = req.body;

    // Validate required fields
    if (!name) {
      return res.status(400).json({ 
        message: 'Partner name is required' 
      });
    }

    // Get the user who created this partner
    let createdBy = null;
    if (req.user && req.user._id) {
      createdBy = req.user._id;
    } else if (req.user && req.user.email) {
      const adminUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['admin', 'event_office'] } 
      });
      if (adminUser) {
        createdBy = adminUser._id;
      }
    }

    if (!createdBy) {
      return res.status(401).json({ 
        message: 'Unable to identify admin/event office user' 
      });
    }

    // Create new loyalty partner
    const partner = new LoyaltyPartner({
      name: name.trim(),
      description: description ? description.trim() : '',
      website: website ? website.trim() : '',
      logo: logo || null,
      discount: discount ? discount.trim() : '',
      category: category || 'other',
      createdBy: createdBy
    });

    await partner.save();

    // Send notifications to eligible users about the new partner
    try {
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor'],
        'new_loyalty_partner',
        'New Loyalty Partner Added',
        `A new partner "${partner.name}" has been added to the GUC loyalty program. Check out the benefits!`,
        'loyalty_partner',
        partner._id
      );
    } catch (notifErr) {
      console.error('Error sending new partner notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Loyalty partner created: ${partner.name} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'Loyalty partner created successfully',
      partner: {
        id: partner._id,
        name: partner.name,
        description: partner.description,
        website: partner.website,
        discount: partner.discount,
        category: partner.category,
        createdAt: partner.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating loyalty partner:', err);
    res.status(500).json({ message: 'Server error during loyalty partner creation' });
  }
};

// Get all loyalty partners
const getAllLoyaltyPartners = async (req, res) => {
  try {
    const partners = await LoyaltyPartner.find()
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      partners: partners,
      total: partners.length
    });
  } catch (err) {
    console.error('Error fetching loyalty partners:', err);
    res.status(500).json({ message: 'Server error fetching loyalty partners' });
  }
};

// Get a single loyalty partner by ID
const getLoyaltyPartnerById = async (req, res) => {
  try {
    const { partnerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(partnerId)) {
      return res.status(400).json({ message: 'Invalid partner ID format' });
    }

    const partner = await LoyaltyPartner.findById(partnerId)
      .populate('createdBy', 'firstName lastName email')
      .lean();

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    res.status(200).json({
      success: true,
      partner: partner
    });
  } catch (err) {
    console.error('Error fetching loyalty partner:', err);
    res.status(500).json({ message: 'Server error fetching loyalty partner' });
  }
};

// Update a loyalty partner (Admin/Event Office only)
const updateLoyaltyPartner = async (req, res) => {
  try {
    const { partnerId } = req.params;
    const { name, description, website, logo, discount, category } = req.body;

    if (!mongoose.Types.ObjectId.isValid(partnerId)) {
      return res.status(400).json({ message: 'Invalid partner ID format' });
    }

    const partner = await LoyaltyPartner.findById(partnerId);

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    // Update fields if provided
    if (name !== undefined) partner.name = name.trim();
    if (description !== undefined) partner.description = description ? description.trim() : '';
    if (website !== undefined) partner.website = website ? website.trim() : '';
    if (logo !== undefined) partner.logo = logo || null;
    if (discount !== undefined) partner.discount = discount ? discount.trim() : '';
    if (category !== undefined) partner.category = category || 'other';

    await partner.save();

    console.log(`✅ Loyalty partner updated: ${partner.name}`);

    res.status(200).json({
      success: true,
      message: 'Loyalty partner updated successfully',
      partner: {
        id: partner._id,
        name: partner.name,
        description: partner.description,
        website: partner.website,
        discount: partner.discount,
        category: partner.category,
        updatedAt: partner.updatedAt
      }
    });
  } catch (err) {
    console.error('Error updating loyalty partner:', err);
    res.status(500).json({ message: 'Server error updating loyalty partner' });
  }
};

// Delete a loyalty partner (Admin/Event Office only)
const deleteLoyaltyPartner = async (req, res) => {
  try {
    const { partnerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(partnerId)) {
      return res.status(400).json({ message: 'Invalid partner ID format' });
    }

    const partner = await LoyaltyPartner.findByIdAndDelete(partnerId);

    if (!partner) {
      return res.status(404).json({ message: 'Loyalty partner not found' });
    }

    console.log(`✅ Loyalty partner deleted: ${partner.name}`);

    res.status(200).json({
      success: true,
      message: 'Loyalty partner deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting loyalty partner:', err);
    res.status(500).json({ message: 'Server error deleting loyalty partner' });
  }
};

module.exports = {
  createLoyaltyPartner,
  getAllLoyaltyPartners,
  getLoyaltyPartnerById,
  updateLoyaltyPartner,
  deleteLoyaltyPartner
};

