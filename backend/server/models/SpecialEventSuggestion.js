const mongoose = require('mongoose');

const specialEventSuggestionSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },
  type: { 
    type: String, 
    required: true, 
    trim: true 
  },
  artistName: {
    type: String,
    trim: true,
    default: ''
  },
  description: { 
    type: String, 
    required: true, 
    trim: true 
  },
  location: { 
    type: String, 
    trim: true 
  },
  suggestedDate: {
    type: Date,
    default: null
  },
  suggestedTime: {
    type: String,
    trim: true,
    default: ''
  },
  additionalNotes: {
    type: String,
    trim: true,
    default: ''
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'approved', 'rejected'],
    default: 'pending'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  reviewNotes: {
    type: String,
    trim: true,
    default: ''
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
specialEventSuggestionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for efficient queries
specialEventSuggestionSchema.index({ submittedBy: 1 });
specialEventSuggestionSchema.index({ status: 1 });
specialEventSuggestionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('SpecialEventSuggestion', specialEventSuggestionSchema);
