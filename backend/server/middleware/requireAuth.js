const { getSession, storeSession } = require('./sessionStore');
const User = require('../models/User');
const Vendor = require('../models/Vendor');

// Middleware to require any authenticated user (any role)
const requireAuth = async (req, res, next) => {
  try {
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: 'No session ID provided. Please log in.'
      });
    }

    // Check in-memory session store first
    let sessionData = getSession(sessionId);
    
    // If not in memory, check database (User or Vendor)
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
        // Restore session to memory so we don't have to query DB every time
        storeSession(sessionId, sessionData);
      } else {
        const vendor = await Vendor.findOne({ sessionId });
        if (vendor) {
          sessionData = {
            _id: vendor._id,
            email: vendor.email,
            role: 'vendor',
            companyName: vendor.companyName
          };
          // Restore session to memory so we don't have to query DB every time
          storeSession(sessionId, sessionData);
        }
      }
    }

    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    // Attach user data to request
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

module.exports = requireAuth;

