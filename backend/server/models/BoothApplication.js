const mongoose = require('mongoose');

const attendeeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  idImage: { type: String, required: true } // Base64 encoded ID image
}, { _id: false });

const boothApplicationSchema = new mongoose.Schema({
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  boothSize: { type: String, enum: ['2x2', '4x4'], required: true },
  durationWeeks: { type: Number, enum: [1,2,3,4], required: true },
  boothLocation: { type: String, required: true, trim: true },
  attendees: { type: [attendeeSchema], validate: v => Array.isArray(v) && v.length > 0 && v.length <= 5 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  participationFee: { type: Number, default: 0, min: 0 },
  paymentDeadline: { type: Date, default: null },
  paymentStatus: { type: String, enum: ['pending', 'completed', 'overdue'], default: 'pending' },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: null },
  cancelled: { type: Boolean, default: false },
  cancelledAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

boothApplicationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('BoothApplication', boothApplicationSchema);




