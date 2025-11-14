// routes/gymScheduleRoutes.js
const express = require("express");
const router = express.Router();
const GymSession = require("../models/GymSession");
const auth = require("../middleware/auth");

// POST /api/secure/gym/sessions - Create a new gym session
router.post("/sessions", auth, async (req, res) => {
  try {
    console.log('📥 Creating gym session:', req.body);
    
    // Validate required fields
    const required = ['name', 'type', 'date', 'startTime', 'endTime', 'duration', 'maxParticipants'];
    for (const field of required) {
      if (!req.body[field]) {
        return res.status(400).json({ 
          success: false,
          message: `${field} is required` 
        });
      }
    }

    // Validate duration
    if (req.body.duration < 15) {
      return res.status(400).json({
        success: false,
        message: 'Session must be at least 15 minutes long'
      });
    }

    // Validate maxParticipants
    if (req.body.maxParticipants < 1) {
      return res.status(400).json({
        success: false,
        message: 'Must have at least 1 participant'
      });
    }

    // Create the session
    const gymSession = new GymSession({
      ...req.body,
      createdBy: req.user.userId // From auth middleware
    });

    const savedSession = await gymSession.save();
    console.log('✅ Gym session created:', savedSession._id);
    
    res.status(201).json({
      success: true,
      message: 'Gym session created successfully',
      session: savedSession
    });
    
  } catch (error) {
    console.error('❌ Gym session creation error:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// GET /api/secure/gym/sessions?month=YYYY-MM[&type=...]
router.get("/sessions", async (req, res) => {
  try {
    const month = req.query.month;
    const type  = req.query.type;

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ message: "month must be YYYY-MM" });
    }

    const parts = month.split("-");
    const year  = Number(parts[0]);
    const mm    = Number(parts[1]); // 1..12

    const start = new Date(Date.UTC(year, mm - 1, 1, 0, 0, 0));
    const end   = new Date(Date.UTC(year, mm,     1, 0, 0, 0)); // first day of next month

    const q = { date: { $gte: start, $lt: end } };
    if (type) q.type = type; // e.g. yoga, pilates, aerobics, zumba, cross_circuit, kick_boxing

    const sessions = await GymSession.find(q).sort({ date: 1, startTime: 1 }).lean();
    return res.json({ month, count: sessions.length, results: sessions });
  } catch (err) {
    return res.status(500).json({ message: err?.message || "Failed to fetch sessions" });
  }
});

// GET /api/secure/gym/sessions/calendar?year=2025
router.get("/sessions/calendar", async (req, res) => {
  try {
    const nowYear = new Date().getUTCFullYear();
    const year = Number(req.query.year) || nowYear;

    const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0));
    const end   = new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0));

    const rows = await GymSession.aggregate([
      { $match: { date: { $gte: start, $lt: end } } },
      { $addFields: { month: { $month: "$date" } } }, // 1..12
      {
        $group: {
          _id: { month: "$month", type: "$type" },
          sessions: {
            $push: {
              _id: "$_id",
              name: "$name",
              type: "$type",
              date: "$date",
              startTime: "$startTime",
              endTime: "$endTime",
              duration: "$duration",
              instructor: "$instructor",
              location: "$location",
              status: "$status"
            }
          }
        }
      },
      {
        $group: {
          _id: "$_id.month",
          byType: { $push: { k: "$_id.type", v: "$sessions" } }
        }
      },
      { $project: { _id: 0, month: "$_id", types: { $arrayToObject: "$byType" } } },
      { $sort: { month: 1 } }
    ]);

    // Ensure all 12 months exist
    const emptyTypes = {
      yoga: [], pilates: [], aerobics: [], zumba: [], cross_circuit: [], kick_boxing: []
    };
    const map = new Map(rows.map(r => [r.month, r]));
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const found = map.get(m);
      return found
        ? { month: m, types: Object.assign({}, emptyTypes, found.types) }
        : { month: m, types: Object.assign({}, emptyTypes) };
    });

    return res.json({ year, months });
  } catch (err) {
    return res.status(500).json({ message: err?.message || "Failed to build calendar" });
  }
});

// GET /api/secure/gym/sessions/all - Get all gym sessions (for management)
router.get("/sessions/all", auth, async (req, res) => {
  try {
    const sessions = await GymSession.find()
      .populate('createdBy', 'name email')
      .sort({ date: 1, startTime: 1 });
    
    res.json({
      success: true,
      sessions
    });
  } catch (error) {
    console.error('❌ Error fetching all gym sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gym sessions'
    });
  }
});

// GET /api/secure/gym/sessions/:id - Get gym session by ID
router.get("/sessions/:id", auth, async (req, res) => {
  try {
    const session = await GymSession.findById(req.params.id)
      .populate('createdBy', 'name email');
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found'
      });
    }
    
    res.json({
      success: true,
      session
    });
  } catch (error) {
    console.error('❌ Error fetching gym session:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gym session'
    });
  }
});

// PUT /api/secure/gym/sessions/:id - Update gym session
router.put("/sessions/:id", auth, async (req, res) => {
  try {
    const session = await GymSession.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Gym session updated successfully',
      session
    });
  } catch (error) {
    console.error('❌ Error updating gym session:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});
// PATCH /api/secure/gym/sessions/:id/cancel - Cancel gym session (Event Office)
router.patch("/sessions/:id/cancel", auth, async (req, res) => {
  try {
    const session = await GymSession.findById(req.params.id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Gym session not found",
      });
    }

    if (session.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Session is already cancelled",
      });
    }

    // Optional: block cancelling completed sessions
    // if (session.status === "completed") {
    //   return res.status(400).json({
    //     success: false,
    //     message: "Completed sessions cannot be cancelled",
    //   });
    // }

    session.status = "cancelled";
    await session.save();

    res.json({
      success: true,
      message: "Gym session cancelled successfully",
      session,
    });
  } catch (error) {
    console.error("❌ Error cancelling gym session:", error);
    res.status(500).json({
      success: false,
      message: "Error cancelling gym session",
    });
  }
});

// DELETE /api/secure/gym/sessions/:id - Delete gym session
router.delete("/sessions/:id", auth, async (req, res) => {
  try {
    const session = await GymSession.findByIdAndDelete(req.params.id);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Gym session deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting gym session:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting gym session'
    });
  }
});


module.exports = router;