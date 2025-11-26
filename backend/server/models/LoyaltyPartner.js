const mongoose = require('mongoose');

const loyaltyPartnerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['restaurant', 'retail', 'entertainment', 'services', 'travel', 'fitness', 'education', 'other'],
    required: true
  },
  logo: {
    type: String,
    default: null
  },
  discount: {
    type: String,
    required: true
  },promoCode: {                 // 🔹 NEW
    type: String,
    trim: true,
    default: null
  },
  location: {
    type: String,
    required: true
  },
  contactInfo: {
    phone: { type: String, default: null },
    email: { type: String, default: null },
    website: { type: String, default: null }
  },
  terms: {
    type: String,
    default: ''
  },
  validFrom: {
    type: Date,
    default: Date.now
  },
  validUntil: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
    default: null
  },
  notificationSent: {
    type: Boolean,
    default: false
  },
  notificationSentAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Index for faster queries
loyaltyPartnerSchema.index({ isActive: 1, createdAt: -1 });
loyaltyPartnerSchema.index({ category: 1 });

module.exports = mongoose.model('LoyaltyPartner', loyaltyPartnerSchema);
