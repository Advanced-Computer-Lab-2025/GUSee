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
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'needs_revision'],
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
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  isPublished: {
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

workshopSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Workshop', workshopSchema);