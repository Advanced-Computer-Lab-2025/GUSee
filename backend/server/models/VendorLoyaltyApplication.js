const mongoose = require('mongoose');

const vendorLoyaltyApplicationSchema = new mongoose.Schema({
  vendorId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Vendor', 
    required: true 
  },
  discountRate: { 
    type: Number, 
    required: true, 
    min: 0, 
    max: 100 
  },
  promoCode: { 
    type: String, 
    required: true, 
    trim: true,
    uppercase: true
  },
  termsAndConditions: { 
    type: String, 
    required: true, 
    trim: true 
  },
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },
  reviewedBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    default: null 
  },
  reviewedAt: { 
    type: Date, 
    default: null 
  },
  rejectionReason: { 
    type: String, 
    default: null 
  },
  cancelled: {
    type: Boolean,
    default: false
  },
  cancelledAt: {
    type: Date,
    default: null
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

vendorLoyaltyApplicationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for faster queries
vendorLoyaltyApplicationSchema.index({ vendorId: 1, status: 1 });
vendorLoyaltyApplicationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('VendorLoyaltyApplication', vendorLoyaltyApplicationSchema);

