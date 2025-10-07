// server/middleware/requireLogin.js
const User = require('../models/User');
const Vendor = require('../models/Vendor');

// Try to load an optional in-memory session store (only needed for hardcoded accounts)
let sessionStore = null;
try {
  sessionStore = require('../sessionStore'); // safe if file doesn't exist
} catch (_) {
  // ignore; we'll still work for DB users/vendors
}

module.exports = async function requireLogin(req, res, next) {
  try {
    const auth = req.headers.authorization || '';
    let sid = null;

    // Accept: "Session <id>" OR "Bearer <id>" OR "x-session-id" header
    if (auth.startsWith('Session ')) sid = auth.slice(8).trim();
    else if (auth.startsWith('Bearer ')) sid = auth.slice(7).trim();
    else if (req.headers['x-session-id']) sid = String(req.headers['x-session-id']).trim();

    if (!sid) {
      return res.status(401).json({ message: 'Missing Authorization token or session id' });
    }

    // 1) DB User session?
    const user = await User.findOne({ sessionId: sid }).select('_id firstName lastName email role');
    if (user) {
      req.user = { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role };
      return next();
    }

    // 2) DB Vendor session?
    const vendor = await Vendor.findOne({ sessionId: sid }).select('_id name email role');
    if (vendor) {
      req.user = { _id: vendor._id, firstName: vendor.name || 'Vendor', lastName: '', email: vendor.email, role: vendor.role || 'vendor' };
      return next();
    }

    // 3) Hardcoded account session? (only if sessionStore is present)
    if (sessionStore && sessionStore.get) {
      const hardcoded = sessionStore.get(sid);
      if (hardcoded) {
        req.user = { _id: 'hardcoded', ...hardcoded };
        return next();
      }
    }

    return res.status(401).json({ message: 'Invalid or expired session' });
  } catch (err) {
    console.error('requireLogin error:', err);
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
};
