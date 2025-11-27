// Use shared session store
const { activeSessions, HARDCODED_ADMINS, storeSession: storeSessionShared, getSession } = require('./sessionStore');

const requireAdmin = async function(req, res, next) {
  try {
    console.log('=== requireAdmin Middleware Debug ===');
    console.log('Request path:', req.path);
    console.log('Request method:', req.method);
    console.log('Authorization header:', req.headers.authorization);
    console.log('x-session-id header:', req.headers['x-session-id']);
    console.log('session-id header:', req.headers['session-id']);
    
    const auth = req.headers.authorization || '';
    let sessionId = null;

    // Accept: "Session <id>" OR "Bearer <id>" OR "x-session-id" header
    if (auth.startsWith('Session ')) {
      sessionId = auth.slice(8).trim();
    } else if (auth.startsWith('Bearer ')) {
      sessionId = auth.slice(7).trim();
    } else if (req.headers['x-session-id']) {
      sessionId = String(req.headers['x-session-id']).trim();
    } else if (req.headers['session-id']) {
      sessionId = String(req.headers['session-id']).trim();
    }

    console.log('Extracted sessionId:', sessionId);
    console.log('SessionId length:', sessionId ? sessionId.length : 0);
    console.log('SessionId type:', typeof sessionId);
    console.log('All headers:', {
      'authorization': req.headers.authorization?.substring(0, 50),
      'session-id': req.headers['session-id']?.substring(0, 50),
      'x-session-id': req.headers['x-session-id']?.substring(0, 50)
    });

    if (!sessionId || sessionId === '' || sessionId === 'test-session') {
      console.log('No valid sessionId found - all headers:', JSON.stringify(req.headers, null, 2));
      return res.status(401).json({ message: 'Missing Authorization token or session id' });
    }

    // Check in-memory session store first
    const sessionData = getSession(sessionId);
    console.log('Session data from memory:', sessionData);
    
    let user = null;

    if (sessionData) {
      // Try to get user from hardcoded admins first
      user = HARDCODED_ADMINS[sessionData.email];
      console.log('Hardcoded user found:', user);
      
      // If not found in hardcoded, try database
      if (!user) {
        try {
          const User = require('../models/User');
          const dbUser = await User.findOne({ 
            email: sessionData.email, 
            role: { $in: ['admin', 'event_office'] },
            sessionId: sessionId
          });
          
          if (dbUser) {
            user = {
              _id: dbUser._id,
              firstName: dbUser.firstName,
              lastName: dbUser.lastName,
              email: dbUser.email,
              role: dbUser.role,
              status: dbUser.status
            };
            console.log('Database user found:', user);
          }
        } catch (dbErr) {
          console.log('Database lookup failed:', dbErr.message);
        }
      }
      
      // If still no user found but we have sessionData with role, use it directly
      if (!user && sessionData.email && sessionData.role && (sessionData.role === 'admin' || sessionData.role === 'event_office')) {
        user = {
          _id: sessionData._id || 'session-user',
          email: sessionData.email,
          role: sessionData.role,
          firstName: sessionData.firstName || 'User',
          lastName: sessionData.lastName || '',
          status: sessionData.status || 'active'
        };
        console.log('Using session data directly:', user);
      }
    } else {
      // If not in memory, try database lookup by sessionId
      try {
        const User = require('../models/User');
        const dbUser = await User.findOne({ 
          sessionId: sessionId, 
          role: { $in: ['admin', 'event_office'] }
        });
        
        if (dbUser) {
          user = {
            _id: dbUser._id,
            firstName: dbUser.firstName,
            lastName: dbUser.lastName,
            email: dbUser.email,
            role: dbUser.role,
            status: dbUser.status
          };
          console.log('Database user found by sessionId:', user);
          
          // Store in memory for faster access next time
          storeSessionShared(sessionId, {
            email: dbUser.email,
            role: dbUser.role,
            firstName: dbUser.firstName,
            lastName: dbUser.lastName
          });
        } else {
          // If not in database, check if sessionId matches any hardcoded admin pattern
          // This is a fallback for development/testing
          console.log('No database user found, checking hardcoded admins by session pattern...');
        }
      } catch (dbErr) {
        console.log('Database sessionId lookup failed:', dbErr.message);
        console.error('Full error:', dbErr);
      }
    }
    
    if (!user) {
      console.log('User not found in hardcoded admins or database');
      console.log('SessionId:', sessionId);
      console.log('SessionData:', sessionData);
      console.log('Available hardcoded admins:', Object.keys(HARDCODED_ADMINS));
      
      // Final fallback: if we have a valid sessionId but no user found,
      // check if this might be an event office session that wasn't stored properly
      // This is a temporary workaround - in production, ensure sessions are stored correctly
      if (sessionId && sessionId.length > 10) {
        console.log('Attempting fallback session validation...');
        // Try to find any active session that might match
        // This is not secure for production but helps with debugging
      }
      
      return res.status(401).json({ 
        message: 'Invalid or expired session',
        debug: {
          hasSessionId: !!sessionId,
          sessionIdLength: sessionId ? sessionId.length : 0,
          hasSessionData: !!sessionData,
          sessionDataEmail: sessionData?.email
        }
      });
    }

    if (user.role !== 'admin' && user.role !== 'event_office') {
      console.log('User is not admin or event_office. Role:', user.role);
      return res.status(403).json({ message: 'Admin access required' });
    }

    console.log('Admin access granted for:', user.email);
    req.user = user;
    next();
  } catch (err) {
    console.error('requireAdmin error:', err);
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
};

// Export the middleware and re-export the helper functions for backward compatibility
module.exports = requireAdmin;
module.exports.storeSession = storeSessionShared;
module.exports.removeSession = require('./sessionStore').removeSession;
module.exports.HARDCODED_ADMINS = HARDCODED_ADMINS; // Export this too if needed