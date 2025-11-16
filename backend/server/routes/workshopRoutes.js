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
router.get('/professor/:profId', workshopController.getWorkshopsByProfessor);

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
    console.log("🔍 Participants route called for workshop:", req.params.workshopId);
    
    const { workshopId } = req.params;
    const userId = await resolveUserId(req);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) return res.status(404).json({ message: "Workshop not found" });
    
    // Check if user is the creator (convert both to string for comparison)
    if (workshop.createdBy.toString() !== userId.toString()) {
      return res.status(403).json({ message: "Forbidden - Not the workshop creator" });
    }

    // FIX: Get participants from Registration collection instead of workshop.registeredUsers
    const registrations = await Registration.find({
      eventId: workshopId,
      kind: "workshop"
    }).select("fullName email userId");

    const participants = registrations.map(reg => ({
      fullName: reg.fullName,
      email: reg.email
    }));

    const remainingSpots = Math.max(0, workshop.capacity - participants.length);

    console.log("✅ Sending participants response:", { 
      participantsCount: participants.length, 
      remainingSpots,
      capacity: workshop.capacity
    });

    res.json({ 
      participants: participants, 
      remainingSpots 
    });
  } catch (err) {
    console.error("Error in participants route:", err);
    res.status(500).json({ message: "Server error: " + err.message });
  }
});

// GET /api/secure/workshops/:workshopId/status
router.get("/:workshopId/status", async (req, res) => {
  try {
    console.log("🔍 Status route called for workshop:", req.params.workshopId);
    
    const { workshopId } = req.params;
    const userId = await resolveUserId(req);
    if (!userId) {
      console.log("❌ No user ID found");
      return res.status(401).json({ message: "Unauthorized" });
    }

    console.log("👤 User ID:", userId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      console.log("❌ Workshop not found:", workshopId);
      return res.status(404).json({ message: "Workshop not found" });
    }

    console.log("📊 Workshop found - Status:", workshop.status);
    console.log("📊 Workshop - revisionNotes:", workshop.revisionNotes);
    console.log("📊 Workshop - createdBy:", workshop.createdBy);

    // Get requested edits from revisionNotes field
    const requestedEdits = workshop.revisionNotes ? [workshop.revisionNotes] : [];

    const response = { 
      status: workshop.status || "unknown", 
      requestedEdits: requestedEdits 
    };

    console.log("✅ Sending response:", response);
    res.json(response);
    
  } catch (err) {
    console.error("❌ Error in status route:", err);
    res.status(500).json({ message: "Server error: " + err.message });
  }
});

// ===== ADD THESE MISSING ENDPOINTS TO workshopRoutes.js =====

// Get all pending workshops for Event Office
router.get('/admin/pending', async (req, res) => {
  try {
    const workshops = await Workshop.find({ 
      status: 'pending',
      deleted: { $ne: true }
    }).sort({ createdAt: -1 });
    
    res.json({ workshops });
  } catch (error) {
    console.error('Error fetching pending workshops:', error);
    res.status(500).json({ message: error.message });
  }
});

// Get all approved workshops for Event Office
router.get('/admin/approved', async (req, res) => {
  try {
    const workshops = await Workshop.find({ 
      status: 'approved',
      deleted: { $ne: true }
    }).sort({ createdAt: -1 });
    
    res.json({ workshops });
  } catch (error) {
    console.error('Error fetching approved workshops:', error);
    res.status(500).json({ message: error.message });
  }
});

// Approve a workshop
router.put('/:id/approve', async (req, res) => {
  try {
    const workshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'approved',
        approvedBy: req.user?.name || 'Event Office',
        approvedAt: new Date(),
        isPublished: true
      },
      { new: true }
    );

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    // Create notification for professor
    await Notification.create({
      type: 'workshop_approved',
      title: 'Workshop Approved',
      message: `Your workshop "${workshop.name}" has been approved and published.`,
      recipientRole: 'professor',
      recipientId: workshop.createdBy,
      relatedEntity: { type: 'workshop', id: workshop._id },
      createdBy: 'system'
    });

    res.json({ message: 'Workshop approved successfully', workshop });
  } catch (error) {
    console.error('Error approving workshop:', error);
    res.status(500).json({ message: error.message });
  }
});

// Reject a workshop
router.put('/:id/reject', async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    
    if (!rejectionReason) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const workshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'rejected',
        rejectionReason,
        approvedBy: null,
        approvedAt: null,
        isPublished: false
      },
      { new: true }
    );

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    // Create notification for professor
    await Notification.create({
      type: 'workshop_rejected',
      title: 'Workshop Rejected',
      message: `Your workshop "${workshop.name}" has been rejected. Reason: ${rejectionReason}`,
      recipientRole: 'professor',
      recipientId: workshop.createdBy,
      relatedEntity: { type: 'workshop', id: workshop._id },
      createdBy: 'system'
    });

    res.json({ message: 'Workshop rejected successfully', workshop });
  } catch (error) {
    console.error('Error rejecting workshop:', error);
    res.status(500).json({ message: error.message });
  }
});

// Request edits for a workshop
router.put('/:id/request-edits', async (req, res) => {
  try {
    const { revisionNotes } = req.body;
    
    if (!revisionNotes) {
      return res.status(400).json({ message: 'Revision notes are required' });
    }

    const workshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'needs_revision',
        revisionNotes,
        approvedBy: null,
        approvedAt: null,
        isPublished: false
      },
      { new: true }
    );

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    // Create notification for professor
    await Notification.create({
      type: 'workshop_needs_revision',
      title: 'Workshop Revision Requested',
      message: `Your workshop "${workshop.name}" needs revisions. Notes: ${revisionNotes}`,
      recipientRole: 'professor',
      recipientId: workshop.createdBy,
      relatedEntity: { type: 'workshop', id: workshop._id },
      createdBy: 'system'
    });

    res.json({ message: 'Edit request sent successfully', workshop });
  } catch (error) {
    console.error('Error requesting edits:', error);
    res.status(500).json({ message: error.message });
  }
});

// Archive a workshop
router.put('/:id/archive', async (req, res) => {
  try {
    const workshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'archived',
        isPublished: false
      },
      { new: true }
    );

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    res.json({ message: 'Workshop archived successfully', workshop });
  } catch (error) {
    console.error('Error archiving workshop:', error);
    res.status(500).json({ message: error.message });
  }
});

// Delete a workshop (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    const workshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      { 
        deleted: true,
        deletedAt: new Date()
      },
      { new: true }
    );

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    res.json({ message: 'Workshop deleted successfully' });
  } catch (error) {
    console.error('Error deleting workshop:', error);
    res.status(500).json({ message: error.message });
  }
});

// Get all workshops (for admin/event office)
router.get('/', async (req, res) => {
  try {
    const workshops = await Workshop.find({ 
      deleted: { $ne: true }
    }).sort({ createdAt: -1 });
    
    res.json({ workshops });
  } catch (error) {
    console.error('Error fetching all workshops:', error);
    res.status(500).json({ message: error.message });
  }
});



module.exports = router;