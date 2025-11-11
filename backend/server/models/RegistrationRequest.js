const mongoose = require('mongoose');

const registrationRequestSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: function() {
      return this.requestedRole !== 'vendor';
    }
  },
  lastName: {
    type: String,
    required: function() {
      return this.requestedRole !== 'vendor';
    }
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  requestedRole: {
    type: String,
    required: true,
    enum: ['student', 'staff', 'ta', 'professor', 'vendor']
  },
  idNumber: {
    type: String,
    required: function() {
      return this.requestedRole !== 'vendor';
    }
  },
  companyName: {
    type: String,
    required: function() {
      return this.requestedRole === 'vendor';
    }
  },
  taxCard: {
    type: String,
    required: function() {
      return this.requestedRole === 'vendor';
    }
  },
  logo: {
    type: String,
    required: function() {
      return this.requestedRole === 'vendor';
    }
  },
  additionalInfo: {
    type: String,
    maxlength: 500
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  processedAt: Date
}, {
  timestamps: true
});

// Index for efficient queries
registrationRequestSchema.index({ status: 1, createdAt: -1 });
registrationRequestSchema.index({ email: 1, status: 1 });

module.exports = mongoose.model('RegistrationRequest', registrationRequestSchema);