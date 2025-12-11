const express = require('express');
const router = express.Router();
const {
  createSpecialEvent,
  getMySpecialEvents,
  getAllSpecialEvents,
  getSpecialEventById,
  updateSpecialEvent,
  deleteSpecialEvent
} = require('../controllers/specialEventController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Middleware to require authentication (any logged-in user)
const requireAuth = async (req, res, next) => {
  try {
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    const User = require('../models/User');
    const { getSession } = require('../middleware/sessionStore');
    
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

// Event Office routes
router.post('/create', requireEventOffice, createSpecialEvent);
router.get('/my-events', requireEventOffice, getMySpecialEvents);
router.put('/:specialEventId', requireEventOffice, updateSpecialEvent);
router.delete('/:specialEventId', requireEventOffice, deleteSpecialEvent);

// Public routes (for all authenticated users)
router.get('/all', requireAuth, getAllSpecialEvents);
router.get('/:specialEventId', requireAuth, getSpecialEventById);

module.exports = router;
