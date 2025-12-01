// Middleware to require event_office authentication
const { getSession, storeSession, HARDCODED_ADMINS } = require('./sessionStore');
const User = require('../models/User');

const requireEventOffice = async (req, res, next) => {
  try {
    // Get session ID from headers
    const sessionId = req.headers['session-id'] || req.headers['x-session-id'];
    
    console.log('🔐 [requireEventOffice] Session ID:', sessionId);
    
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: 'No session ID provided. Please log in.'
      });
    }

    // Check in-memory session store first
    let sessionData = getSession(sessionId);
    console.log('🔐 [requireEventOffice] Session from memory:', sessionData ? 'Found' : 'Not found');
    
    // If session exists but missing _id, fetch from database
    if (sessionData && !sessionData._id && sessionData.email) {
      console.log('🔐 [requireEventOffice] Session found but missing _id, fetching from DB for:', sessionData.email);
      const user = await User.findOne({ email: sessionData.email });
      if (user) {
        sessionData._id = user._id;
        sessionData.firstName = user.firstName;
        sessionData.lastName = user.lastName;
        sessionData.role = user.role;
      } else {
        // Check hardcoded accounts
        if (HARDCODED_ADMINS[sessionData.email]) {
          const hardcoded = HARDCODED_ADMINS[sessionData.email];
          if (hardcoded.role === 'event_office' || hardcoded.role === 'admin') {
            sessionData._id = hardcoded._id;
            sessionData.firstName = hardcoded.firstName;
            sessionData.lastName = hardcoded.lastName;
            sessionData.role = hardcoded.role;
          }
        }
      }
    }
    
    // If not in memory, check database
    if (!sessionData) {
      console.log('🔐 [requireEventOffice] Checking database for sessionId:', sessionId);
      const user = await User.findOne({ sessionId });
      if (user) {
        console.log('🔐 [requireEventOffice] Found user in database:', user.email, user.role);
        sessionData = {
          _id: user._id,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName
        };
        // Restore session to memory so we don't have to query DB every time
        storeSession(sessionId, sessionData);
        console.log('✅ [requireEventOffice] Session restored to memory');
      } else {
        console.log('🔐 [requireEventOffice] No user found in database with sessionId');
      }
    }
    
    // Final fallback: check if session exists in memory but wasn't found above
    if (!sessionData) {
      const memSession = getSession(sessionId);
      if (memSession && memSession.email) {
        // Try database first
        const user = await User.findOne({ email: memSession.email });
        if (user) {
          sessionData = {
            _id: user._id,
            email: user.email,
            role: user.role,
            firstName: user.firstName,
            lastName: user.lastName
          };
          // Update session in memory with complete data
          storeSession(sessionId, sessionData);
        } else {
          // Check hardcoded accounts
          const hardcoded = HARDCODED_ADMINS[memSession.email];
          if (hardcoded && (hardcoded.role === 'event_office' || hardcoded.role === 'admin')) {
            sessionData = {
              _id: hardcoded._id,
              email: hardcoded.email,
              role: hardcoded.role,
              firstName: hardcoded.firstName,
              lastName: hardcoded.lastName
            };
            // Update session in memory with complete data
            storeSession(sessionId, sessionData);
          }
        }
      }
    }

    if (!sessionData) {
      console.log('❌ [requireEventOffice] No session data found');
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session. Please log in again.'
      });
    }

    console.log('🔐 [requireEventOffice] Session data:', {
      email: sessionData.email,
      role: sessionData.role,
      hasId: !!sessionData._id
    });

    // Verify user is event_office or admin (admin can also manage events)
    if (sessionData.role !== 'event_office' && sessionData.role !== 'admin') {
      console.log('❌ [requireEventOffice] Access denied - role:', sessionData.role);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Event Office privileges required.'
      });
    }

    console.log('✅ [requireEventOffice] Access granted for:', sessionData.email);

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

