const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const vendorSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  companyName: {
    type: String,
    required: true,
    trim: true
  },
  taxCard: {
    type: String,
    required: false // Optional to allow existing vendors without this field to log in
  },
  logo: {
    type: String,
    required: false // Optional to allow existing vendors without this field to log in
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'blocked'],
    default: 'active' // Vendors are active immediately upon signup
  },
  wallet: {
    balance: {
      type: Number,
      default: 0,
      min: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  sessionId: {
    type: String,
    default: null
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

// Hash password before saving
vendorSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Update updatedAt before saving
vendorSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Compare password method
vendorSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Index for efficient queries
vendorSchema.index({ email: 1 });
vendorSchema.index({ sessionId: 1 });

module.exports = mongoose.model('Vendor', vendorSchema);

