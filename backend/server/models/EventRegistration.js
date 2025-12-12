const mongoose = require('mongoose');

const eventRegistrationSchema = new mongoose.Schema({
  eventType: {
    type: String,
    enum: ['workshop', 'trip', 'gymSession', 'specialEvent'],
    required: true
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'eventTypeModel'
  },
  eventTypeModel: {
    type: String,
    enum: ['Workshop', 'Trip', 'GymSession', 'SpecialEvent'],
    required: true
  },
  registrantName: {
    type: String,
    required: true,
    trim: true
  },
  registrantEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  registrantId: {
    type: String,
    required: true,
    trim: true
  },
  registrantRole: {
    type: String,
    enum: ['student', 'staff', 'ta', 'professor'],
    required: true
  },
  registeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['registered', 'cancelled', 'attended', 'absent'],
    default: 'registered'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded', 'not_required'],
    default: 'pending'
  },
  paymentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    default: null
  },
  priceAtRegistration: {
    type: Number,
    default: 0,
    min: 0
  },
  discountApplied: {
    type: Boolean,
    default: false
  },
  discountPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  discountAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  discountAppliedAt: {
    type: Date,
    default: null
  },
  discountSource: {
    type: String,
    enum: ['qr', 'referral', 'manual', 'auto', null],
    default: null
  },
  referredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  referralUsed: {
    type: Boolean,
    default: false
  },
  referralCode: {
    type: String,
    default: null
  },
  registeredAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt before saving
eventRegistrationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compound index to prevent duplicate registrations
eventRegistrationSchema.index({ eventType: 1, eventId: 1, registrantEmail: 1 }, { unique: true });
eventRegistrationSchema.index({ eventType: 1, eventId: 1, registrantId: 1 }, { unique: true });
eventRegistrationSchema.index({ registeredBy: 1 });
eventRegistrationSchema.index({ eventType: 1, eventId: 1 });

module.exports = mongoose.model('EventRegistration', eventRegistrationSchema);

