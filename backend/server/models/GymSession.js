const mongoose = require('mongoose');

const gymSessionSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true
  },
  time: {
    type: String, // Store as string (e.g., "14:30" for 2:30 PM)
    required: true,
    trim: true
  },
  duration: {
    type: Number, // Duration in minutes
    required: true,
    min: 1
  },
  type: {
    type: String,
    enum: ['yoga', 'pilates', 'aerobics', 'zumba', 'crossCircuit', 'kickBoxing'],
    required: true
  },
  maxParticipants: {
    type: Number,
    required: true,
    min: 1
  },
  registeredCount: {
    type: Number,
    default: 0,
    min: 0
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['upcoming', 'ongoing', 'completed', 'cancelled'],
    default: 'upcoming'
  },
  archived: {
    type: Boolean,
    default: false
  },
  archivedAt: {
    type: Date
  },
  allowedRoles: [{
    type: String,
    enum: ['student', 'staff', 'ta', 'professor']
  }],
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
gymSessionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
gymSessionSchema.index({ date: 1 });
gymSessionSchema.index({ status: 1 });
gymSessionSchema.index({ type: 1 });
gymSessionSchema.index({ createdBy: 1 });

module.exports = mongoose.model('GymSession', gymSessionSchema);

