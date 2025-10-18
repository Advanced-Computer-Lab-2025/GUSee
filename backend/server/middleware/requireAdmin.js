const HARDCODED_ADMINS = {
  'admin@guc.edu.eg': {
    _id: 'admin-user',
    firstName: 'System',
    lastName: 'Administrator',
    email: 'admin@guc.edu.eg',
    role: 'admin',
    status: 'active'
  },
  'events@guc.edu.eg': {
    _id: 'event-office-user', 
    firstName: 'Event',
    lastName: 'Office',
    email: 'events@guc.edu.eg',
    role: 'event_office',
    status: 'active'
  }
};

// In-memory session store (for development without DB)
const activeSessions = new Map();

const requireAdmin = async function(req, res, next) {
  try {
    console.log('=== requireAdmin Middleware Debug ===');
    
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

    if (!sessionId) {
      console.log('No sessionId found');
      return res.status(401).json({ message: 'Missing Authorization token or session id' });
    }

    // Check in-memory session store first
    const sessionData = activeSessions.get(sessionId);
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
        }
      } catch (dbErr) {
        console.log('Database sessionId lookup failed:', dbErr.message);
      }
    }
    
    if (!user) {
      console.log('User not found in hardcoded admins or database');
      return res.status(401).json({ message: 'Invalid or expired session' });
    }

    if (user.role !== 'admin' && user.role !== 'event_office') {
      console.log('User is not admin. Role:', user.role);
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

// Helper function to store sessions (call this after successful login)
const storeSession = (sessionId, userData) => {
  activeSessions.set(sessionId, userData);
  console.log('Stored session:', sessionId, 'for user:', userData.email);
  console.log('Active sessions count:', activeSessions.size);
};

// Helper function to remove sessions (call this on logout)
const removeSession = (sessionId) => {
  activeSessions.delete(sessionId);
  console.log('Removed session:', sessionId);
};

// Export both the middleware and the helper functions
module.exports = requireAdmin;
module.exports.storeSession = storeSession;
module.exports.removeSession = removeSession;
module.exports.HARDCODED_ADMINS = HARDCODED_ADMINS; // Export this too if needed