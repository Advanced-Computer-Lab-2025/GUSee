// server/middleware/requireLogin.js
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { getSession, HARDCODED_ADMINS } = require('./sessionStore');

module.exports = async function requireLogin(req, res, next) {
  try {
    const auth = req.headers.authorization || '';
    let sid = null;

    // Accept: "Session <id>" OR "Bearer <id>" OR "x-session-id" header OR "session-id" header
    if (auth.startsWith('Session ')) sid = auth.slice(8).trim();
    else if (auth.startsWith('Bearer ')) sid = auth.slice(7).trim();
    else if (req.headers['x-session-id']) sid = String(req.headers['x-session-id']).trim();
    else if (req.headers['session-id']) sid = String(req.headers['session-id']).trim();

    if (!sid) {
      return res.status(401).json({ message: 'Missing Authorization token or session id' });
    }

    // 1) Check in-memory session store first (for hardcoded admin/event_office accounts)
    const sessionData = getSession(sid);
    if (sessionData) {
      // Check if it's a hardcoded admin account
      const hardcodedUser = HARDCODED_ADMINS[sessionData.email];
      if (hardcodedUser) {
        req.user = {
          _id: hardcodedUser._id,
          firstName: hardcodedUser.firstName,
          lastName: hardcodedUser.lastName,
          email: hardcodedUser.email,
          role: hardcodedUser.role
        };
        return next();
      }
      
      // If not hardcoded, try database lookup
      try {
        const user = await User.findOne({ 
          email: sessionData.email,
          role: sessionData.role 
        }).select('_id firstName lastName email role');
        
        if (user) {
          req.user = {
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role
          };
          return next();
        }
      } catch (dbErr) {
        console.log('Database lookup failed for session data:', dbErr.message);
      }
    }

    // 2) DB User session?
    const user = await User.findOne({ sessionId: sid }).select('_id firstName lastName email role');
    if (user) {
      req.user = { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };
      return next();
    }

    // 3) DB Vendor session?
    const vendor = await Vendor.findOne({ sessionId: sid }).select('_id name email role');
    if (vendor) {
      req.user = { _id: vendor._id, firstName: vendor.name || 'Vendor', lastName: '', email: vendor.email, role: vendor.role || 'vendor' };
      return next();
    }

    return res.status(401).json({ message: 'Invalid or expired session' });
  } catch (err) {
    console.error('requireLogin error:', err);
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
};
