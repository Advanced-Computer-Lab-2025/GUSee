const express = require('express');
const router = express.Router();
const workshopController = require('../controllers/workshopController');
const Notification = require("../models/Notification");
// === ADD THESE 2 LINES ===
const Workshop = require("../models/Workshop");
const Registration = require("../models/Registration");
// =========================

// === ADD HELPER FUNCTIONS ===
function getSessionId(req) {
  const h = req.headers || {};
  if (h["session-id"]) return h["session-id"];
  if (h["x-session-id"]) return h["x-session-id"];
  const auth = h["authorization"];
  if (auth && typeof auth === "string" && auth.startsWith("Session ")) {
    return auth.slice("Session ".length).trim();
  }
  if (req.query?.sessionId) return req.query.sessionId;
  if (req.body?.sessionId) return req.body.sessionId;
  return null;
}

async function resolveUserId(req) {
  if (req.user?._id) return req.user._id;
  const sid = getSessionId(req);
  if (!sid) return null;

  const User = require("../models/User");
  const u = await User.findOne({ sessionId: sid }).select("_id").lean();
  if (u?._id) return u._id;

  let Vendor;
  try { Vendor = require("../models/Vendor"); } catch (_) { Vendor = null; }
  if (Vendor) {
    const v = await Vendor.findOne({ sessionId: sid }).select("_id").lean();
    if (v?._id) return v._id;
  }
  return null;
}
// ============================

// Test route
router.get('/test', workshopController.testWorkshop);

// Create a new workshop
router.post('/', workshopController.createWorkshop);

// GET /api/secure/workshops/notifications
router.get("/notifications", async (req, res) => {
  try {
    const userId = await resolveUserId(req); // get logged-in user's ID
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const notifications = await Notification.find({
      recipientRole: "professor",
      $or: [{ recipientId: userId }, { recipientId: null }] // either for this professor or all professors
    }).sort({ createdAt: -1 }).limit(20); // latest 20

    res.json({ notifications });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch notifications" });
  }
});

// Get all workshops by professor ID
router.get('/:profId', workshopController.getWorkshopsByProfessor);

// Update a workshop
router.put('/:id', workshopController.updateWorkshop);

// PATCH /api/secure/workshops/:workshopId
router.patch("/:workshopId", async (req, res) => {
  try {
    const { workshopId } = req.params;
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) return res.status(404).json({ message: "Workshop not found" });

    // Only creator (professor) can edit
    if (!workshop.createdBy.equals(userId))
      return res.status(403).json({ message: "Forbidden" });

    const updates = req.body; // contains fields to update
    Object.assign(workshop, updates);
    await workshop.save();

    // After await workshop.save();
    if (["accepted", "rejected"].includes(workshop.status)) {
    const Notification = require("../models/Notification");
    await Notification.create({
    type: workshop.status === "accepted" ? "workshop_approved" : "workshop_rejected",
    title: `Workshop ${workshop.status}`,
    message: `Your workshop "${workshop.title}" has been ${workshop.status}`,
    recipientRole: "professor",
    recipientId: workshop.createdBy, // this professor only
    relatedEntity: { type: "workshop", id: workshop._id },
    createdBy: "system"
  });
    }

    res.json({ message: "Workshop updated successfully", workshop });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/secure/workshops/:workshopId/participants
router.get("/:workshopId/participants", async (req, res) => {
  try {
    const { workshopId } = req.params;
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) return res.status(404).json({ message: "Workshop not found" });
    if (!workshop.createdBy.equals(userId))
      return res.status(403).json({ message: "Forbidden" });

    const participants = await Registration.find({
      eventId: workshopId,
      kind: "workshop",
    }).select("fullName email");

    const remainingSpots = workshop.capacity - participants.length;

    res.json({ participants, remainingSpots });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/secure/workshops/:workshopId/status
router.get("/:workshopId/status", async (req, res) => {
  try {
    const { workshopId } = req.params;
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const workshop = await Workshop.findById(workshopId).select("status requestedEdits");
    if (!workshop) return res.status(404).json({ message: "Workshop not found" });

    res.json({ status: workshop.status, requestedEdits: workshop.requestedEdits || [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});



module.exports = router;
