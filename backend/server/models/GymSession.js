const mongoose = require('mongoose');

const gymSessionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    required: true,
    enum: ['yoga', 'pilates', 'aerobics', 'zumba', 'cross_circuit', 'kick_boxing']
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String,
    required: true
  },
  duration: {
    type: Number,
    required: true,
    min: 15
  },
  maxParticipants: {
    type: Number,
    required: true,
    min: 1
  },
  location: {
    type: String,
    default: 'GUC Gym'
  },
  instructor: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: new mongoose.Types.ObjectId() // ← Add default value
  },
  status: {
    type: String,
    default: 'scheduled',
    enum: ['scheduled', 'cancelled', 'completed', 'archived']
  },
  registeredUsers: [{
    type: String,
    default: []
  }],
  // ADD RATINGS AND COMMENTS FIELDS
  ratings: [{
    userId: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: String,
    createdAt: { type: Date, default: Date.now }
  }],
  comments: [{
    userId: { type: String, required: true },
    comment: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }],
  averageRating: { type: Number, default: 0 },
  totalRatings: { type: Number, default: 0 },
  totalComments: { type: Number, default: 0 }
}, {
  timestamps: true
});

module.exports = mongoose.model('GymSession', gymSessionSchema);