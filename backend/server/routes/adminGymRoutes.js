// routes/adminGymRoutes.js
const express = require('express');
const router = express.Router();

const GymSession = require('../models/GymSession');
const requireAdmin = require('../middleware/requireAdmin');
const User = require('../models/User');
const { sendGymSessionUpdateEmail } = require('../utils/emailService');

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
    const oldSession = await GymSession.findById(req.params.id);
    if (!oldSession) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found',
      });
    }

    const session = await GymSession.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    // Check if important details changed
    const importantChanges = 
      (req.body.date && new Date(req.body.date).toDateString() !== oldSession.date.toDateString()) ||
      (req.body.startTime && req.body.startTime !== oldSession.startTime) ||
      (req.body.endTime && req.body.endTime !== oldSession.endTime) ||
      (req.body.location && req.body.location !== oldSession.location);

    if (importantChanges && oldSession.registeredUsers && oldSession.registeredUsers.length > 0) {
      try {
        // Get user details
        const users = await User.find({ 
          _id: { $in: oldSession.registeredUsers } 
        }).select('email firstName lastName');

        // Send emails
        let emailCount = 0;
        for (const user of users) {
          if (user.email) {
            const emailSent = await sendGymSessionUpdateEmail(
              user.email,
              `${user.firstName} ${user.lastName}`,
              session.name,
              'edited',
              oldSession.date,
              session.date,
              `${oldSession.startTime} - ${oldSession.endTime}`,
              `${session.startTime} - ${session.endTime}`
            );
            if (emailSent) {
              emailCount++;
              console.log(`✅ [ADMIN GYM DEBUG] Email sent to: ${user.email}`);
            } else {
              console.log(`❌ [ADMIN GYM DEBUG] Failed to send email to: ${user.email}`);
            }
          }
        }
        console.log(`✅ [ADMIN GYM DEBUG] Total emails sent: ${emailCount}`);
      } catch (emailError) {
        console.error('❌ [ADMIN GYM DEBUG] Error in email sending:', emailError);
      }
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

    // === ADD EMAIL NOTIFICATION HERE ===
    if (session.registeredUsers && session.registeredUsers.length > 0) {
      try {

        // Get user details
        const users = await User.find({ 
          _id: { $in: session.registeredUsers } 
        }).select('email firstName lastName');

        // Send cancellation emails
        let emailCount = 0;
        for (const user of users) {
          if (user.email) {
            const emailSent = await sendGymSessionUpdateEmail(
              user.email,
              `${user.firstName} ${user.lastName}`,
              session.name,
              'cancelled',
              session.date,
              null,
              `${session.startTime} - ${session.endTime}`,
              null
            );
            if (emailSent) {
              emailCount++;
              console.log(`✅ [ADMIN GYM DEBUG] Cancellation email sent to: ${user.email}`);
            } else {
              console.log(`❌ [ADMIN GYM DEBUG] Failed to send cancellation email to: ${user.email}`);
            }
          }
        }
        console.log(`✅ [ADMIN GYM DEBUG] Total cancellation emails sent: ${emailCount}`);
      } catch (emailError) {
        console.error('❌ [ADMIN GYM DEBUG] Error in cancellation email sending:', emailError);
      }
    }
    // === END EMAIL NOTIFICATION ===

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
