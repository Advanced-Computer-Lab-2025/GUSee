// server/middleware/requireLogin.js
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { getSession, HARDCODED_ADMINS } = require('./sessionStore');

module.exports = async function requireLogin(req, res, next) {
  try {
    console.log('🔐 [requireLogin] Path:', req.path, 'Method:', req.method);
    console.log('🔐 [requireLogin] Headers:', JSON.stringify({
      authorization: req.headers.authorization,
      'session-id': req.headers['session-id'],
      'x-session-id': req.headers['x-session-id']
    }));
    
    const auth = req.headers.authorization || '';
    let sid = null;

    // Accept: "Session <id>" OR "Bearer <id>" OR "x-session-id" header OR "session-id" header
    if (auth.startsWith('Session ')) sid = auth.slice(8).trim();
    else if (auth.startsWith('Bearer ')) sid = auth.slice(7).trim();
    else if (req.headers['x-session-id']) sid = String(req.headers['x-session-id']).trim();
    else if (req.headers['session-id']) sid = String(req.headers['session-id']).trim();

    console.log('🔐 [requireLogin] Extracted session ID:', sid);

    if (!sid) {
      console.log('❌ [requireLogin] No session ID found');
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
    console.log('🔐 [requireLogin] Looking up user by sessionId...');
    const user = await User.findOne({ sessionId: sid }).select('_id firstName lastName email role');
    console.log('🔐 [requireLogin] User lookup result:', user ? `Found: ${user.email}` : 'Not found');
    if (user) {
      req.user = { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };
      console.log('✅ [requireLogin] User authenticated:', user.email);
      return next();
    }

    // 3) DB Vendor session?
    console.log('🔐 [requireLogin] Looking up vendor by sessionId...');
    const vendor = await Vendor.findOne({ sessionId: sid }).select('_id name email role');
    console.log('🔐 [requireLogin] Vendor lookup result:', vendor ? `Found: ${vendor.email}` : 'Not found');
    if (vendor) {
      req.user = { _id: vendor._id, firstName: vendor.name || 'Vendor', lastName: '', email: vendor.email, role: vendor.role || 'vendor' };
      console.log('✅ [requireLogin] Vendor authenticated:', vendor.email);
      return next();
    }

    console.log('❌ [requireLogin] No user/vendor found for session:', sid);
    return res.status(401).json({ message: 'Invalid or expired session' });
  } catch (err) {
    console.error('requireLogin error:', err);
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
};
