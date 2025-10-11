const mongoose = require('mongoose');

const courtSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['basketball', 'tennis', 'football'],
    required: true
  },
  location: {
    type: String,
    required: true
  },
  availableSlots: [{
    type: String // Format: "11:00-12:00"
  }],
  status: {
    type: String,
    enum: ['active', 'maintenance'],
    default: 'active'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Court', courtSchema);