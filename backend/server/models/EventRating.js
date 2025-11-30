const mongoose = require('mongoose');

const eventRatingSchema = new mongoose.Schema({
  eventType: {
    type: String,
    enum: ['bazaar', 'trip', 'conference', 'workshop', 'booth'],
    required: true
  },
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'eventTypeModel'
  },
  eventTypeModel: {
    type: String,
    enum: ['Bazaar', 'Trip', 'Conference', 'Workshop'],
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    default: 3 // Default rating when only comment is provided
  },
  comment: {
    type: String,
    trim: true,
    maxlength: 500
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
eventRatingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compound index to prevent duplicate ratings from same user for same event
eventRatingSchema.index({ eventType: 1, eventId: 1, userId: 1 }, { unique: true });
eventRatingSchema.index({ eventType: 1, eventId: 1 });
eventRatingSchema.index({ userId: 1 });

module.exports = mongoose.model('EventRating', eventRatingSchema);

