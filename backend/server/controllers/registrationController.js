// controllers/registrationController.js
import mongoose from "mongoose";
import Registration from "../models/Registration.js";
import Bazaar from "../models/Bazaar.js"; // you already have this
import Workshop from "../models/Workshop.js"
import Trip from "../models/Trip.js"
import Conference from "../models/Conference.js"
import GymSession from "../models/GymSession.js";

const KIND_TO_MODEL = {
  bazaar:     Bazaar,
   trip:       Trip,
   conference: Conference,
   workshop:   Workshop,
   gymSession: GymSession
};

// controllers/registrationController.js
export async function registerEvent(req, res, next) {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { kind, eventId, fullName, email, schoolId, eventName } = req.body || {};
    // validate presence of required body fields
    for (const f of ["kind", "eventId", "fullName", "email", "schoolId"]) {
      if (!req.body?.[f]) return res.status(400).json({ message: `Missing field: ${f}` });
    }

    const Model = KIND_TO_MODEL[kind];
    if (!Model) return res.status(400).json({ message: `Unsupported kind: ${kind}` });

    // Ensure event exists
    const exists = await Model.exists({ _id: eventId });
    if (!exists) return res.status(404).json({ message: `No ${kind} found with id ${eventId}` });

    // Upsert with all required fields & validators ON
    const reg = await Registration.findOneAndUpdate(
      { userId, kind, eventId },
      { $setOnInsert: { userId, kind, eventId, fullName, email, schoolId, eventName } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

      // ADD THIS CODE AFTER SUCCESSFUL REGISTRATION:
    if (normalizedKind === 'gymSession') {
      await GymSession.findByIdAndUpdate(
        eventId,
        { $addToSet: { registeredUsers: userId } },
        { new: true }
      );
      console.log('✅ Added user to gym session registeredUsers');
    }

    return res.status(201).json({ message: "Registered", registration: reg });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(200).json({ message: "Already registered" });
    }
    next(err);
  }
}

// DELETE /api/secure/registrations/:kind/:eventId
export async function unregisterEvent(req, res, next) {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { kind, eventId } = req.params;
    if (!kind || !eventId) return res.status(400).json({ message: "kind and eventId are required" });

    const deleted = await Registration.findOneAndDelete({ userId, kind, eventId });
    if (!deleted) return res.status(404).json({ message: "Not registered" });

    return res.json({ message: "Unregistered" });
  } catch (err) {
    next(err);
  }
}

// GET /api/secure/registrations
// Returns a light payload you can intersect on the frontend.
// If you later want full event objects, you can populate by kind.
export async function getMyRegistrations(req, res, next) {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const regs = await Registration.find({ userId }).lean();
    // Output shape: { registrations: [{ kind, eventId }] }
    const registrations = regs.map(r => ({ kind: r.kind, eventId: r.eventId?.toString?.() || String(r.eventId) }));
    return res.json({ registrations });
  } catch (err) {
    next(err);
  }
}
