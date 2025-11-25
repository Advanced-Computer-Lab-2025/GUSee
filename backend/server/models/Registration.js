// backend/server/models/Registration.js
const mongoose = require("mongoose");
const { Schema } = mongoose;

const RegistrationSchema = new Schema(
  {
    userId:   { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind:     { type: String, enum: ["workshop", "trip", "bazaar", "conference", "gymSession"], required: true },
    eventId:  { type: Schema.Types.ObjectId, required: true },

    fullName: { type: String, required: true },
    email:    { type: String, required: true },
    schoolId: { type: String, required: false, default: '' }, // Optional - some users may not have schoolId

    eventName:{ type: String },
    
    // Payment fields
    paymentStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded', 'cancelled'],
      default: 'pending'
    },
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
      default: null
    },
    amount: {
      type: Number,
      default: 0,
      min: 0
    },
    paidAt: {
      type: Date,
      default: null
    },
    // Cancellation fields
    cancelledAt: {
      type: Date,
      default: null
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

RegistrationSchema.index({ userId: 1, kind: 1, eventId: 1 }, { unique: true });

module.exports = mongoose.model("Registration", RegistrationSchema);