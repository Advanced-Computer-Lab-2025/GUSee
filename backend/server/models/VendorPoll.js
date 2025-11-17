const mongoose = require('mongoose');

const vendorPollSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  vendors: [{
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true
    },
    companyName: {
      type: String,
      required: true
    },
    description: {
      type: String,
      default: ''
    },
    votes: {
      type: Number,
      default: 0
    },
    voters: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },
      votedAt: {
        type: Date,
        default: Date.now
      }
    }]
  }],
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  allowMultipleVotes: {
    type: Boolean,
    default: false
  },
  maxVotesPerUser: {
    type: Number,
    default: 1,
    min: 1
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,     // or just remove this line
    default: null,
  },
  
  totalVotes: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'closed', 'cancelled'],
    default: 'draft'
  }
}, {
  timestamps: true
},);

// Index for faster queries
vendorPollSchema.index({ isActive: 1, endDate: -1 });
vendorPollSchema.index({ status: 1 });
vendorPollSchema.index({ 'vendors.vendorId': 1 });

// Virtual to check if poll is expired
vendorPollSchema.virtual('isExpired').get(function() {
  return new Date() > this.endDate;
});

// Method to check if user has voted
vendorPollSchema.methods.hasUserVoted = function(userId) {
  return this.vendors.some(vendor => 
    vendor.voters.some(voter => voter.userId.toString() === userId.toString())
  );
};

// Method to get user's vote count
vendorPollSchema.methods.getUserVoteCount = function(userId) {
  let count = 0;
  this.vendors.forEach(vendor => {
    if (vendor.voters.some(voter => voter.userId.toString() === userId.toString())) {
      count++;
    }
  });
  return count;
};

module.exports = mongoose.model('VendorPoll', vendorPollSchema);
