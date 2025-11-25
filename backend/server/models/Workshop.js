const mongoose = require('mongoose');

const workshopSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },
  location: { 
    type: String, 
    enum: ['GUC Cairo', 'GUC Berlin'],
    required: true 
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
  agenda: { 
    type: String, 
    required: true, 
    trim: true 
  },
  faculty: { 
    type: String, 
    required: true, 
    trim: true 
  },
  professors: [{ 
    type: String, 
    trim: true 
  }],
  requiredBudget: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  fundingSource: { 
    type: String, 
    enum: ['external', 'GUC'],
    required: true 
  },
  extraResources: { 
    type: String, 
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
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  
  createdBy: {
    type: String,
    required: true,
    default: 'professor-system'
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'needs_revision', 'archived'],
    default: 'draft'
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  revisionNotes: {
    type: String,
    trim: true
  },
  approvedBy: {
    type: String,
    default: null
  },
  approvedAt: {
    type: Date
  },
  isPublished: {
    type: Boolean,
    default: false
  },
  lastEditedBy: {
    type: String,
    default: null
  },
  lastEditedAt: {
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
  certificateSent: {
    type: Boolean,
    default: false
  },
  registeredUsers: [{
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
  totalComments: { type: Number, default: 0 }
});

workshopSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  if (this.isModified('status') && (this.status === 'needs_revision' || this.status === 'pending')) {
    this.lastEditedAt = new Date();
  }
  
  next();
});

module.exports = mongoose.model('Workshop', workshopSchema);