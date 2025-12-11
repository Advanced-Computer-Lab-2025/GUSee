const mongoose = require('mongoose');

const waitlistSchema = new mongoose.Schema({
  eventType: {
    type: String,
    enum: ['workshop', 'trip', 'gymSession'],
    required: true
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'eventTypeModel'
  },
  eventTypeModel: {
    type: String,
    enum: ['Workshop', 'Trip', 'GymSession'],
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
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
  position: {
    type: Number,
    required: true,
    default: 1
  },
  status: {
    type: String,
    enum: ['waiting', 'notified', 'promoted', 'cancelled'],
    default: 'waiting'
  },
  notifiedAt: {
    type: Date,
    default: null
  },
  promotedAt: {
    type: Date,
    default: null
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt before saving
waitlistSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compound index to prevent duplicate waitlist entries
waitlistSchema.index({ eventType: 1, eventId: 1, userId: 1 }, { unique: true });
waitlistSchema.index({ eventType: 1, eventId: 1, registrantEmail: 1 }, { unique: true });
waitlistSchema.index({ eventType: 1, eventId: 1, position: 1 });
waitlistSchema.index({ userId: 1 });
waitlistSchema.index({ eventType: 1, eventId: 1, status: 1 });

module.exports = mongoose.model('Waitlist', waitlistSchema);

