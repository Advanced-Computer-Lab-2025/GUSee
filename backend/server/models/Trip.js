const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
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
  price: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  startDate: { 
    type: Date, 
    required: true 
  },
  endDate: { 
    type: Date, 
    required: true 
  },
  description: { 
    type: String, 
    required: true, 
    trim: true 
  },
  capacity: { 
    type: Number, 
    required: true, 
    min: 1 
  },
  registrationDeadline: { 
    type: Date, 
    required: true 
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
  registeredCount: {
    type: Number,
    default: 0,
    min: 0
  },
  discountActive: {
    type: Boolean,
    default: true
  },
  discountPercentage: {
    type: Number,
    default: 20,
    min: 0,
    max: 100
  },
  discountSlots: {
    type: Number,
    default: 4,
    min: 0
  },
  discountClaimedCount: {
    type: Number,
    default: 0,
    min: 0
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
tripSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
tripSchema.index({ startDate: 1 });
tripSchema.index({ status: 1 });
tripSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Trip', tripSchema);

