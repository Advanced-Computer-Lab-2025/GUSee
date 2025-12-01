const mongoose = require('mongoose');

const conferenceSchema = new mongoose.Schema({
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
  websiteLink: { 
    type: String, 
    required: true, 
    trim: true 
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
conferenceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for efficient queries
conferenceSchema.index({ startDate: 1 });
conferenceSchema.index({ status: 1 });
conferenceSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Conference', conferenceSchema);

