const { getSession, HARDCODED_ADMINS } = require('./sessionStore');
const User = require('../models/User');

const requireRegistrationAuth = async (req, res, next) => {
  const sessionId = req.headers['session-id'] || req.headers['x-session-id'];

  if (!sessionId) {
    return res.status(401).json({ message: 'Authentication required: No session ID provided' });
  }

  const session = getSession(sessionId);

  if (!session || !session.email) {
    return res.status(401).json({ message: 'Authentication required: Invalid session' });
  }

  try {
    // First try to find a user in DB that matches both email and sessionId
    let user = await User.findOne({ email: session.email, sessionId: sessionId });

    // If not found, allow fallback for hardcoded admin/event_office accounts
    if (!user) {
      const hardcoded = HARDCODED_ADMINS[session.email];
      if (hardcoded) {
        // Construct a user-like object from hardcoded admin entry
        user = {
          _id: hardcoded._id,
          email: hardcoded.email,
          firstName: hardcoded.firstName,
          lastName: hardcoded.lastName,
          role: hardcoded.role,
          status: hardcoded.status || 'active'
        };
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Authentication required: User not found or session expired' });
    }

    // Check if the user has a role that is allowed to register for events or view gym schedule
    const allowedRoles = ['student', 'staff', 'ta', 'professor', 'event_office'];
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ message: 'Access denied: Only students, staff, TA, professors, and event office can perform this action' });
    }

    // Attach user object to request (normalize Mongoose doc to plain object if needed)
    req.user = (user.toObject && typeof user.toObject === 'function') ? user.toObject() : user;
    next();
  } catch (error) {
    console.error('Error in requireRegistrationAuth middleware:', error);
    res.status(500).json({ message: 'Server error during authentication' });
  }
};

module.exports = requireRegistrationAuth;

