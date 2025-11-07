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
    type: String,  // Changed from ObjectId to String
    required: true,
    default: 'events-office-system'  // Default value for hardcoded account
  },
  status: {
    type: String,
    enum: ['upcoming', 'ongoing', 'completed', 'cancelled', 'archived'],
    default: 'upcoming'
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  },
  deleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  },
  participants: [{
    type: String,
    default: []
  }],
  allowedRoles: [{
    type: String,
    enum: ['student', 'staff', 'ta', 'professor', 'admin', 'event_office'],
    default: []
  }]
});

tripSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

tripSchema.methods.hasStarted = function() {
  return new Date() >= this.startDate;
};

module.exports = mongoose.model('Trip', tripSchema);