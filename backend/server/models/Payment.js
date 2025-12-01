const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'userTypeModel',
    required: true
  },
  userTypeModel: {
    type: String,
    enum: ['User', 'Vendor'],
    default: 'User'
  },
  registrationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EventRegistration',
    required: function() {
      // Don't require registrationId for wallet top-ups
      if (this.userTypeModel === 'User') {
        // Check if this is a wallet top-up by checking metadata
        if (this.metadata && (this.metadata.get ? this.metadata.get('type') : this.metadata.type) === 'wallet_topup') {
          return false;
        }
        return true;
      }
      return false;
    },
    default: null
  },
  eventType: {
    type: String,
    enum: ['workshop', 'trip', 'bazaar', 'booth'],
    required: false
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    required: false,
    refPath: 'eventTypeModel'
  },
  eventTypeModel: {
    type: String,
    enum: ['Workshop', 'Trip', 'Bazaar', 'VendorBazaarApplication', 'VendorBoothApplication'],
    required: false
  },
  applicationId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'eventTypeModel', // Dynamic reference based on eventTypeModel
    default: null
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'USD',
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['stripe', 'wallet'],
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending',
    required: true
  },
  stripePaymentIntentId: {
    type: String,
    default: null
  },
  stripeChargeId: {
    type: String,
    default: null
  },
  transactionId: {
    type: String,
    unique: true,
    required: true
  },
  walletTransactionId: {
    type: String,
    default: null
  },
  paidAt: {
    type: Date,
    default: null
  },
  refundedAt: {
    type: Date,
    default: null
  },
  refundReason: {
    type: String,
    trim: true,
    default: null
  },
  metadata: {
    type: Map,
    of: String,
    default: {}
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
paymentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes
paymentSchema.index({ userId: 1 });
paymentSchema.index({ registrationId: 1 });
paymentSchema.index({ eventType: 1, eventId: 1 });
paymentSchema.index({ transactionId: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);

