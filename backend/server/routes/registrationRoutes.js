// backend/server/routes/registrationRoutes.js
const express = require("express");
const router = express.Router();
const Registration = require("../models/Registration");

// All routes assume you already have auth middleware that sets req.user (or session).
// If not, you can still accept anonymous but you'll miss userId.

function requireFields(obj, fields) {
  const missing = fields.filter((f) => !obj[f]);
  if (missing.length) {
    const err = new Error(`Missing field(s): ${missing.join(", ")}`);
    err.status = 400;
    throw err;
  }
}

// POST /api/secure/registrations
// body: { kind: "workshop"|"trip", eventId, fullName, email, schoolId, eventName? }
router.post("/", async (req, res, next) => {
  try {
    const { kind, eventId, fullName, email, schoolId, eventName } = req.body || {};
    requireFields({ kind, eventId, fullName, email, schoolId }, [
      "kind",
      "eventId",
      "fullName",
      "email",
      "schoolId",
    ]);

    if (!["workshop", "trip"].includes(kind)) {
      const e = new Error("kind must be 'workshop' or 'trip'");
      e.status = 400;
      throw e;
    }

    const doc = await Registration.create({
      userId: req.user?._id, // if your auth populates it
      kind,
      eventId,
      fullName,
      email,
      schoolId,
      eventName,
    });

    res.status(201).json({ ok: true, registration: doc });
  } catch (err) {
    // handle duplicate nicely
    if (err?.code === 11000) {
      err = new Error("You are already registered for this event.");
      err.status = 409;
    }
    next(err);
  }
});

// GET /api/secure/registrations/mine  (optional, to show user's registrations)
router.get("/mine", async (req, res, next) => {
  try {
    const q = {};
    if (req.user?._id) q.userId = req.user._id;
    const regs = await Registration.find(q).sort({ createdAt: -1 }).lean();
    res.json({ registrations: regs });
  } catch (err) {
    next(err);
  }
});

// (Optional) DELETE /api/secure/registrations/:id  (unregister)
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    // If you want to enforce ownership:
    const q = { _id: id };
    if (req.user?._id) q.userId = req.user._id;
    const del = await Registration.findOneAndDelete(q);
    if (!del) {
      const e = new Error("Registration not found");
      e.status = 404;
      throw e;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
