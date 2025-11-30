// Middleware to require admin authentication
const { getSession, HARDCODED_ADMINS } = require('./sessionStore');
const User = require('../models/User');

const requireAdmin = async (req, res, next) => {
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
    
    // If session exists but missing _id, fetch from database
    if (sessionData && !sessionData._id) {
      const user = await User.findOne({ email: sessionData.email });
      if (user) {
        sessionData._id = user._id;
        sessionData.firstName = user.firstName;
        sessionData.lastName = user.lastName;
      } else {
        // Check hardcoded admins
        if (HARDCODED_ADMINS[sessionData.email]) {
          sessionData._id = HARDCODED_ADMINS[sessionData.email]._id;
          sessionData.firstName = HARDCODED_ADMINS[sessionData.email].firstName;
          sessionData.lastName = HARDCODED_ADMINS[sessionData.email].lastName;
        }
      }
    }
    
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

    // Check hardcoded admins
    if (!sessionData) {
      // Check if sessionId matches any hardcoded admin (for backward compatibility)
      // This is a fallback - normally hardcoded admins should be in sessionStore
      for (const [email, admin] of Object.entries(HARDCODED_ADMINS)) {
        // This is a simplified check - in production, you'd want better session management
        // For now, we'll rely on the sessionStore
      }
    }

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    // Verify user is an admin
    if (sessionData.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Attach user data to request
    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireAdmin middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

module.exports = requireAdmin;

