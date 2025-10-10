// backend/server/models/Registration.js
const mongoose = require("mongoose");

const RegistrationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // optional
    kind: { type: String, enum: ["workshop", "trip"], required: true },
    eventId: { type: String, required: true },

    // collected from the form
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    schoolId: { type: String, required: true }, // student/staff id

    // optional denormalized bits for quick views
    eventName: { type: String },
  },
  { timestamps: true }
);

RegistrationSchema.index({ kind: 1, eventId: 1, email: 1 }, { unique: true }); // prevent duplicate registrations

module.exports = mongoose.model("Registration", RegistrationSchema);
