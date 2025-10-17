// backend/server/models/Registration.js
const mongoose = require("mongoose");
const { Schema } = mongoose;

const RegistrationSchema = new Schema(
  {
    userId:   { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind:     { type: String, enum: ["workshop", "trip", "bazaar", "conference"], required: true },
    eventId:  { type: Schema.Types.ObjectId, required: true }, // matches your event models' _id type

    fullName: { type: String, required: true },
    email:    { type: String, required: true },
    schoolId: { type: String, required: true },

    eventName:{ type: String },
  },
  { timestamps: true }
);

// Primary uniqueness: one registration per (user,event)
RegistrationSchema.index({ userId: 1, kind: 1, eventId: 1 }, { unique: true });

// Optional policy: also stop duplicate same-email for same event across accounts.
// Uncomment IFF you want that rule.
// RegistrationSchema.index({ email: 1, kind: 1, eventId: 1 }, { unique: true });

module.exports = mongoose.model("Registration", RegistrationSchema);
