const mongoose = require('mongoose');

const registrationRequestSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  requestedRole: {
    type: String,
    enum: ['student', 'staff', 'ta', 'professor', 'vendor'],
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  idNumber: { type: String, trim: true },
  companyName: { type: String, trim: true },
  taxCard: { type: String, trim: true },
  logo: { type: String },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  rejectedAt: Date,
  rejectionReason: { type: String, trim: true },
  assignedRole: {
    type: String,
    enum: ['student', 'staff', 'ta', 'professor', 'admin', 'event_office'],
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Update updatedAt before saving
registrationRequestSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('RegistrationRequest', registrationRequestSchema);

