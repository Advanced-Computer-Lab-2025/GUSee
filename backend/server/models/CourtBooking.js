const mongoose = require('mongoose');

const courtBookingSchema = new mongoose.Schema({
  courtId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Court',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: String, // Store as string (e.g., "14:30" for 2:30 PM)
    required: true,
    trim: true
  },
  endTime: {
    type: String, // Store as string (e.g., "16:00" for 4:00 PM)
    required: true,
    trim: true
  },
  bookedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['confirmed', 'cancelled', 'completed'],
    default: 'confirmed'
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
courtBookingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for efficient queries
courtBookingSchema.index({ courtId: 1, date: 1 });
courtBookingSchema.index({ bookedBy: 1 });
courtBookingSchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('CourtBooking', courtBookingSchema);

