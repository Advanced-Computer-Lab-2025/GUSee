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
      'vendor_application_pending',
      'loyalty_application_approved',
      'loyalty_application_rejected',
      'bazaar_application_approved',
      'bazaar_application_rejected',
      'booth_application_approved',
      'booth_application_rejected'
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
    enum: ['workshop', 'bazaar', 'trip', 'conference', 'gymSession', 'loyaltyPartner', 'loyaltyApplication', 'vendorApplication', 'vendorRequest', 'boothApplication'],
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



