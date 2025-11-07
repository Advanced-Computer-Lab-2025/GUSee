const mongoose = require('mongoose');

const bazaarSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },
  startDate: { 
    type: Date, 
    required: true 
  },
  endDate: { 
    type: Date, 
    required: true 
  },
  location: { 
    type: String, 
    required: true, 
    trim: true 
  },
  description: { 
    type: String, 
    required: true, 
    trim: true 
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
  attendees: [{
    type: String,
    default: []
  }],
  allowedRoles: [{
    type: String,
    enum: ['student', 'staff', 'ta', 'professor', 'admin', 'event_office'],
    default: []
  }]
});

bazaarSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

bazaarSchema.methods.hasStarted = function() {
  return new Date() >= this.startDate;
};

module.exports = mongoose.model('Bazaar', bazaarSchema);