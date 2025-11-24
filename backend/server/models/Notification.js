const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: [
      'workshop_submitted',
      'workshop_approved',
      'workshop_rejected',
      'new_event',
      'event_reminder_1day',
      'event_reminder_1hour',
      'new_loyalty_partner',
      'vendor_request_pending',
      'vendor_application_pending'
    ]
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  relatedEntityType: {
    type: String,
    enum: ['workshop', 'bazaar', 'trip', 'conference', 'gymSession', 'loyaltyPartner', 'vendorApplication', 'vendorRequest'],
    default: null
  },
  relatedEntityId: {
    type: String,
    default: null
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: {
    type: Date,
    default: null
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Index for efficient queries
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

