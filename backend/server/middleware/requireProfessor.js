// Middleware to require professor authentication
const { getSession, HARDCODED_ADMINS } = require('./sessionStore');
const User = require('../models/User');

const requireProfessor = async (req, res, next) => {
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

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    // Verify user is professor or admin (admin can also manage workshops)
    if (sessionData.role !== 'professor' && sessionData.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Professor privileges required.'
      });
    }

    // Attach user data to request
    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireProfessor middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

module.exports = requireProfessor;

