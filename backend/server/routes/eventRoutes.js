const express = require('express');
const router = express.Router();
const { getAllEvents } = require('../controllers/eventController');
const { getSession } = require('../middleware/sessionStore');
const User = require('../models/User');

// Middleware to require authentication (any logged-in user)
const requireAuth = async (req, res, next) => {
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
          role: user.role
        };
      }
    }

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireAuth middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

// Get all upcoming events (accessible to all authenticated users)
router.get('/events/all', requireAuth, getAllEvents);

module.exports = router;

