const mongoose = require('mongoose');

const loyaltyPartnerSchema = new mongoose.Schema({
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: false // Can be created by Event Office or by vendor application
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  website: {
    type: String,
    trim: true
  },
  logo: {
    type: String, // Base64 encoded image or URL
    default: null
  },
  discount: {
    type: String, // e.g., "10% off", "Buy 1 Get 1"
    trim: true
  },
  discountRate: {
    type: Number, // Percentage discount (e.g., 10 for 10%)
    min: 0,
    max: 100
  },
  promoCode: {
    type: String,
    trim: true,
    uppercase: true
  },
  termsAndConditions: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'inactive', 'cancelled', 'rejected'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  approvedAt: {
    type: Date
  },
  rejectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  rejectedAt: {
    type: Date
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  category: {
    type: String,
    enum: ['restaurant', 'retail', 'services', 'entertainment', 'other'],
    default: 'other'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Can be created by vendor or Event Office
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  cancelledAt: {
    type: Date
  }
});

// Update updatedAt before saving
loyaltyPartnerSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
loyaltyPartnerSchema.index({ createdAt: -1 });
loyaltyPartnerSchema.index({ category: 1 });

module.exports = mongoose.model('LoyaltyPartner', loyaltyPartnerSchema);

