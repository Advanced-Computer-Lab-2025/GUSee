const mongoose = require('mongoose');

const boothSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  location: {
    type: String,
    required: true,
    trim: true
  },
  locationMap: {
    type: String, // URL or path to map image showing booth location
    trim: true
  },
  coordinates: {
    x: { type: Number },
    y: { type: Number }
  },
  status: {
    type: String,
    enum: ['available', 'occupied', 'maintenance', 'reserved'],
    default: 'available'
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
boothSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for efficient queries
boothSchema.index({ location: 1 });
boothSchema.index({ status: 1 });

module.exports = mongoose.model('Booth', boothSchema);

