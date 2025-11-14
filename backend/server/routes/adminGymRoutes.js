// routes/adminGymRoutes.js
const express = require('express');
const router = express.Router();

const GymSession = require('../models/GymSession');
const requireAdmin = require('../middleware/requireAdmin');

// GET /api/admin/gym/sessions - list all gym sessions for admin management
router.get('/gym/sessions', requireAdmin, async (req, res) => {
  try {
    const sessions = await GymSession.find().sort({ date: 1, startTime: 1 });
    res.json({
      success: true,
      sessions,
    });
  } catch (error) {
    console.error('❌ Error fetching gym sessions (admin):', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gym sessions',
    });
  }
});

// PUT /api/admin/gym/sessions/:id - update gym session (admin)
router.put('/gym/sessions/:id', requireAdmin, async (req, res) => {
  try {
    const session = await GymSession.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found',
      });
    }

    res.json({
      success: true,
      message: 'Gym session updated successfully',
      session,
    });
  } catch (error) {
    console.error('❌ Error updating gym session (admin):', error);
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

// PATCH /api/admin/gym/sessions/:id/cancel - cancel gym session (admin)
router.patch('/gym/sessions/:id/cancel', requireAdmin, async (req, res) => {
  try {
    const session = await GymSession.findById(req.params.id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found',
      });
    }

    if (session.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Session is already cancelled',
      });
    }

    session.status = 'cancelled';
    await session.save();

    res.json({
      success: true,
      message: 'Gym session cancelled successfully',
      session,
    });
  } catch (error) {
    console.error('❌ Error cancelling gym session (admin):', error);
    res.status(500).json({
      success: false,
      message: 'Error cancelling gym session',
    });
  }
});

module.exports = router;
