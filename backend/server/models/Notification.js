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
    enum: [
      'workshop_approved', 
      'workshop_rejected',
      'workshop_submitted',
      'application_approved', 
      'application_rejected', 
      'payment_required', 
      'payment_received',
      'new_event',
      'event_reminder_1day',
      'event_reminder_1hour',
      'new_loyalty_partner',
      'new_loyalty_partner_available',
      'loyalty_partner_pending',
      'vendor_application_pending',
      'waitlist_promoted',
      'waitlist_position_changed',
      'waitlist_removed'
    ],
    required: true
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
    enum: ['workshop', 'bazaar_application', 'payment', 'bazaar', 'trip', 'conference', 'gymSession', 'loyalty_partner', 'waitlist'],
    default: null
  },
  relatedEntityId: {
    type: mongoose.Schema.Types.ObjectId,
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
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Compound index for efficient queries
notificationSchema.index({ userId: 1, isRead: 1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

