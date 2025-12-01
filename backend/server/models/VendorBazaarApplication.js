const mongoose = require('mongoose');

const vendorBazaarApplicationSchema = new mongoose.Schema({
  bazaarId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bazaar',
    required: true
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true
  },
  boothSize: {
    type: String,
    enum: ['2x2', '4x4'],
    required: true
  },
  attendees: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    idDocument: {
      type: String,
      required: true // ID document is required for each attendee
    }
  }],
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  rejectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectedAt: {
    type: Date
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  participationFee: {
    type: Number,
    default: 0,
    min: 0
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'overdue', 'refunded'],
    default: 'pending'
  },
  paymentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    default: null
  },
  paymentDeadline: {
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

// Update updatedAt before saving
vendorBazaarApplicationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compound index to prevent duplicate applications from same vendor for same bazaar
vendorBazaarApplicationSchema.index({ bazaarId: 1, vendorId: 1 }, { unique: true });
vendorBazaarApplicationSchema.index({ vendorId: 1 });
vendorBazaarApplicationSchema.index({ bazaarId: 1 });
vendorBazaarApplicationSchema.index({ status: 1 });

module.exports = mongoose.model('VendorBazaarApplication', vendorBazaarApplicationSchema);

