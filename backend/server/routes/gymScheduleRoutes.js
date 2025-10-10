// routes/gymScheduleRoutes.js  (CommonJS)
const express = require("express");
const router = express.Router();

// Adjust this path to where your model lives:
const GymSession = require("../models/GymSession"); // <- no .js needed if your env resolves it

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

module.exports = router;
