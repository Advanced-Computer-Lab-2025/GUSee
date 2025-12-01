const mongoose = require('mongoose');

const loyaltyPartnerSchema = new mongoose.Schema({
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
  category: {
    type: String,
    enum: ['restaurant', 'retail', 'services', 'entertainment', 'other'],
    default: 'other'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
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

