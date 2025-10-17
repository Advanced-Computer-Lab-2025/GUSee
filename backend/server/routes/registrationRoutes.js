// server/routes/registrationRoutes.js
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Registration = require("../models/Registration");
const User = require("../models/User");
let Vendor;
try {
  Vendor = require("../models/Vendor");
} catch (_) {
  Vendor = null;
}

// ---------- helpers ----------
function getSessionId(req) {
  const h = req.headers || {};
  // headers (your frontend sends these)
  if (h["session-id"]) return h["session-id"];
  if (h["x-session-id"]) return h["x-session-id"];
  const auth = h["authorization"];
  if (auth && typeof auth === "string" && auth.startsWith("Session ")) {
    return auth.slice("Session ".length).trim();
  }
  // fallback (just in case)
  if (req.query?.sessionId) return req.query.sessionId;
  if (req.body?.sessionId) return req.body.sessionId;
  return null;
}

async function resolveUserId(req) {
  if (req.user?._id) return req.user._id; // if some auth already set it
  const sid = getSessionId(req);
  if (!sid) return null;

  const u = await User.findOne({ sessionId: sid }).select("_id").lean();
  if (u?._id) return u._id;

  if (Vendor) {
    const v = await Vendor.findOne({ sessionId: sid }).select("_id").lean();
    if (v?._id) return v._id;
  }
  return null;
}

function requireFields(obj, fields) {
  const missing = fields.filter((f) => !obj[f]);
  if (missing.length) {
    const e = new Error(`Missing field(s): ${missing.join(", ")}`);
    e.status = 400;
    throw e;
  }
}

function toObjectIdMaybe(id) {
  // Registration.eventId is ObjectId in your model
  if (mongoose.Types.ObjectId.isValid(id)) return new mongoose.Types.ObjectId(id);
  return id; // if your event ids are strings for some kinds, this still works
}

// ---------- routes ----------

// GET /api/secure/registrations/mine
router.get("/mine", async (req, res, next) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const regs = await Registration.find({ userId }).sort({ createdAt: -1 }).lean();
    return res.json({ registrations: regs });
  } catch (err) {
    next(err);
  }
});

// POST /api/secure/registrations
// body: { kind: "workshop"|"trip", eventId, fullName, email, schoolId, eventName? }
router.post("/", async (req, res, next) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { kind, eventId, fullName, email, schoolId, eventName } = req.body || {};
    requireFields({ kind, eventId, fullName, email, schoolId }, [
      "kind",
      "eventId",
      "fullName",
      "email",
      "schoolId",
    ]);

    const KIND = String(kind).toLowerCase();
    if (!["workshop", "trip"].includes(KIND)) {
      const e = new Error("kind must be 'workshop' or 'trip'");
      e.status = 400;
      throw e;
    }

    const eventObjId = toObjectIdMaybe(eventId);

    const reg = await Registration.findOneAndUpdate(
      { userId, kind: KIND, eventId: eventObjId },
      {
        $setOnInsert: {
          userId,
          kind: KIND,
          eventId: eventObjId,
          fullName,
          email,
          schoolId,
          eventName,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    return res.status(201).json({ ok: true, registration: reg });
  } catch (err) {
    if (err?.code === 11000) {
      // unique (userId,kind,eventId) -> already registered
      return res.status(200).json({ ok: true, message: "Already registered" });
    }
    next(err);
  }
});

// DELETE /api/secure/registrations/:id  (enforce ownership)
router.delete("/:id", async (req, res, next) => {
  try {
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { id } = req.params;
    const del = await Registration.findOneAndDelete({ _id: id, userId });
    if (!del) return res.status(404).json({ message: "Registration not found" });

    return res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
