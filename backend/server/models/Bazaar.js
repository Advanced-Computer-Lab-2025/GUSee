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
    type: String,
    required: true,
    default: 'events-office-system'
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
  totalComments: { type: Number, default: 0 },
  qrCode: {
    type: String,
    default: null
  },
  qrCodeGeneratedAt: {
    type: Date,
    default: null
  }
});

bazaarSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

bazaarSchema.methods.hasStarted = function() {
  return new Date() >= this.startDate;
};

module.exports = mongoose.model('Bazaar', bazaarSchema);