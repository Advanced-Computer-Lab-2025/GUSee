const { getSession } = require('./sessionStore');
const Vendor = require('../models/Vendor');
const User = require('../models/User');

// Middleware to require vendor authentication
const requireVendor = async (req, res, next) => {
  try {
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: 'No session ID provided. Please log in.'
      });
    }

    let sessionData = getSession(sessionId);
    
    // If no session in memory, try to find vendor by sessionId in database
    if (!sessionData) {
      const vendor = await Vendor.findOne({ sessionId });
      if (vendor) {
        sessionData = {
          _id: vendor._id,
          email: vendor.email,
          role: 'vendor',
          companyName: vendor.companyName
        };
        // Store in memory for future requests
        const { storeSession } = require('./sessionStore');
        storeSession(sessionId, sessionData);
      }
    }

    // If still no session, check if it's a vendor by email
    if (!sessionData || sessionData.role !== 'vendor') {
      // Try to find vendor by sessionId in database as fallback
      const vendor = await Vendor.findOne({ sessionId });
      if (vendor) {
        sessionData = {
          _id: vendor._id,
          email: vendor.email,
          role: 'vendor',
          companyName: vendor.companyName
        };
        // Store in memory for future requests
        const { storeSession } = require('./sessionStore');
        storeSession(sessionId, sessionData);
      } else {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired session. Please log in again.'
        });
      }
    }

    // Verify user is a vendor
    if (sessionData.role !== 'vendor') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Vendor access required.'
      });
    }

    req.user = sessionData;
    next();
  } catch (error) {
    console.error('❌ requireVendor middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

module.exports = requireVendor;

