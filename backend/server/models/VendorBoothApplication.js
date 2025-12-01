const mongoose = require('mongoose');

const vendorBoothApplicationSchema = new mongoose.Schema({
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
  duration: {
    type: Number,
    enum: [1, 2, 3, 4], // 1-4 weeks
    required: true
  },
  location: {
    type: String,
    required: true,
    trim: true
  },
  locationCoordinates: {
    x: { type: Number },
    y: { type: Number }
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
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
vendorBoothApplicationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Validate attendees count (max 5)
vendorBoothApplicationSchema.pre('validate', function(next) {
  if (this.attendees && this.attendees.length > 5) {
    return next(new Error('Maximum 5 attendees allowed'));
  }
  next();
});

// Indexes for efficient queries
vendorBoothApplicationSchema.index({ vendorId: 1 });
vendorBoothApplicationSchema.index({ status: 1 });
vendorBoothApplicationSchema.index({ startDate: 1, endDate: 1 });
vendorBoothApplicationSchema.index({ location: 1 });

module.exports = mongoose.model('VendorBoothApplication', vendorBoothApplicationSchema);

