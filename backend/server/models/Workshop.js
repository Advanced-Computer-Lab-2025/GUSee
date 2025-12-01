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
  fullAgenda: { 
    type: String, 
    required: true, 
    trim: true 
  },
  facultyResponsible: { 
    type: String, 
    required: true, 
    trim: true 
  },
  participatingProfessors: [{ 
    type: String, 
    trim: true 
  }],
  price: { 
    type: Number, 
    default: 0,
    min: 0 
  },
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
  extraRequiredResources: { 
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
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'edit_requested', 'approved', 'rejected', 'upcoming', 'ongoing', 'completed', 'cancelled'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  rejectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectedAt: {
    type: Date
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  editRequestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  editRequestedAt: {
    type: Date
  },
  editRequestReason: {
    type: String,
    trim: true
  },
  registeredCount: {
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
  certificatesSent: {
    type: Boolean,
    default: false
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
workshopSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
workshopSchema.index({ startDate: 1 });
workshopSchema.index({ status: 1 });
workshopSchema.index({ createdBy: 1 });
workshopSchema.index({ facultyResponsible: 1 });

module.exports = mongoose.model('Workshop', workshopSchema);

