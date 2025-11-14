const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: [
      'workshop_submission', 
      'workshop_approved', 
      'workshop_rejected', 
      'workshop_revision_requested',
      'new_loyalty_partner',
      'payment_success',
      'payment_failed',
      'vendor_poll_created',
      'vendor_poll_closing',
      'event_created',
      'event_reminder'
    ]
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  recipientRole: {
    type: String,
    required: true,
    enum: ['events_office', 'professor', 'admin', 'student', 'staff', 'ta', 'all']
  },
  recipientId: {
    type: String,
    default: null // null means all users with that role
  },
  relatedEntity: {
    type: {
      type: String,
      enum: ['workshop', 'bazaar', 'trip', 'conference', 'gym_session']
    },
    id: mongoose.Schema.Types.ObjectId
  },
  isRead: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Notification', notificationSchema);
