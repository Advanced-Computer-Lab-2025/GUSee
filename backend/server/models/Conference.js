const mongoose = require('mongoose');

const conferenceSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: [true, 'Conference name is required'],
    trim: true 
  },
  startDate: { 
    type: Date, 
    required: [true, 'Start date is required'] 
  },
  endDate: { 
    type: Date, 
    required: [true, 'End date is required'] 
  },
  description: { 
    type: String, 
    required: [true, 'Description is required'],
    trim: true 
  },
  agenda: { 
    type: String, 
    required: [true, 'Agenda is required'],
    trim: true 
  },
  websiteLink: { 
    type: String, 
    trim: true 
  },
  requiredBudget: { 
    type: Number, 
    required: [true, 'Required budget is required'],
    min: [0, 'Budget cannot be negative']
  },
  fundingSource: { 
    type: String, 
    enum: ['external', 'GUC'],
    required: [true, 'Funding source is required']
  },
  extraResources: { 
    type: String, 
    trim: true 
  },
  location: {
    type: String,
    enum: ['GUC Cairo', 'GUC Berlin', 'Online', 'Other'],
    default: 'GUC Cairo'
  },
  createdBy: {
    type: String,  // CHANGED FROM ObjectId to String
    required: true,
    default: 'events-office-system'  // Added default like other models
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'cancelled', 'completed', 'archived'],
    default: 'draft'
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  capacity: {
    type: Number,
    min: 1
  },
  registrationDeadline: {
    type: Date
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

conferenceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Remove the populate references since we're using strings now
conferenceSchema.index({ status: 1 });
conferenceSchema.index({ startDate: 1 });
conferenceSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Conference', conferenceSchema);