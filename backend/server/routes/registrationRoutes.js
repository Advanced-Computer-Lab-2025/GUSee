const express = require('express');
const router = express.Router();
const { registerForWorkshop, registerForTrip, registerForGymSession, registerForSpecialEvent, getMyRegistrations, cancelRegistration, getEventRegistrations } = require('../controllers/registrationController');
const { getSession } = require('../middleware/sessionStore');
const requireEventOffice = require('../middleware/requireEventOffice');
const User = require('../models/User');

// Middleware to require authentication (student, staff, ta, professor)
const requireRegistrationAuth = async (req, res, next) => {
  try {
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: 'No session ID provided. Please log in.'
      });
    }

    let sessionData = getSession(sessionId);
    
    if (!sessionData) {
      const user = await User.findOne({ sessionId });
      if (user) {
        sessionData = {
          _id: user._id,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName
        };
      }
    }

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    // Verify user is student, staff, ta, or professor
    if (!['student', 'staff', 'ta', 'professor'].includes(sessionData.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only students, staff, TA, and professors can register for events.'
      });
    }

    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireRegistrationAuth middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

// Registration routes
router.post('/workshops/:workshopId/register', requireRegistrationAuth, registerForWorkshop);
router.post('/trips/:tripId/register', requireRegistrationAuth, registerForTrip);
router.post('/gym-sessions/:gymSessionId/register', requireRegistrationAuth, registerForGymSession);
router.post('/special-events/:specialEventId/register', requireRegistrationAuth, registerForSpecialEvent);
router.get('/my-registrations', requireRegistrationAuth, getMyRegistrations);
router.post('/cancel/:registrationId', requireRegistrationAuth, cancelRegistration);

// Admin/Event Office routes
router.get('/:eventType/:eventId', requireEventOffice, getEventRegistrations);

module.exports = router;

