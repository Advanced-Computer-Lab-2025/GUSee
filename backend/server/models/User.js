  const mongoose = require('mongoose');
  const bcrypt = require('bcryptjs');

  const userSchema = new mongoose.Schema({
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['student', 'staff', 'ta', 'professor', 'admin', 'event_office'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'blocked'],
      default: 'pending' 
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedAt: Date,
    sessionId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
    favorites: [{
      eventId: { type: String, required: true },
      eventType: { type: String, required: true, enum: ['bazaar', 'trip', 'workshop', 'conference', 'gymSession'] },
      addedAt: { type: Date, default: Date.now }
    }],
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
    }
  });

  // Hash password before saving
  userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    try {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
      next();
    } catch (err) {
      next(err);
    }
  });

  // compare password
  userSchema.methods.comparePassword = function(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
  };

  module.exports = mongoose.model('User', userSchema);