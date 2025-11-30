// Middleware to require event_office authentication
const { getSession, HARDCODED_ADMINS } = require('./sessionStore');
const User = require('../models/User');

const requireEventOffice = async (req, res, next) => {
  try {
    // Get session ID from headers
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: 'No session ID provided. Please log in.'
      });
    }

    // Check in-memory session store first
    let sessionData = getSession(sessionId);
    
    // If not in memory, check database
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

    // Check hardcoded event office/admin - if session exists but missing _id, add it
    if (sessionData && !sessionData._id && sessionData.email) {
      // Check if it's a hardcoded account
      if (HARDCODED_ADMINS[sessionData.email]) {
        const hardcoded = HARDCODED_ADMINS[sessionData.email];
        if (hardcoded.role === 'event_office' || hardcoded.role === 'admin') {
          sessionData._id = hardcoded._id;
          sessionData.firstName = hardcoded.firstName;
          sessionData.lastName = hardcoded.lastName;
        }
      }
    }
    
    // If still no sessionData, check hardcoded accounts
    if (!sessionData) {
      // Check if sessionId matches any hardcoded admin/event_office
      const memSession = getSession(sessionId);
      if (memSession && memSession.email) {
        const hardcoded = HARDCODED_ADMINS[memSession.email];
        if (hardcoded && (hardcoded.role === 'event_office' || hardcoded.role === 'admin')) {
          sessionData = {
            _id: hardcoded._id,
            email: hardcoded.email,
            role: hardcoded.role,
            firstName: hardcoded.firstName,
            lastName: hardcoded.lastName
          };
        }
      }
    }

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    // Verify user is event_office or admin (admin can also manage events)
    if (sessionData.role !== 'event_office' && sessionData.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Event Office privileges required.'
      });
    }

    // Attach user data to request
    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireEventOffice middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

module.exports = requireEventOffice;

