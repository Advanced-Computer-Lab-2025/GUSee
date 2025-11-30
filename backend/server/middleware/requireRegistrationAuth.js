const { getSession } = require('./sessionStore');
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
    const user = await User.findOne({ email: session.email, sessionId: sessionId });

    if (!user) {
      return res.status(401).json({ message: 'Authentication required: User not found or session expired' });
    }

    // Check if the user has a role that is allowed to register for events or view gym schedule
    const allowedRoles = ['student', 'staff', 'ta', 'professor', 'event_office'];
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ message: 'Access denied: Only students, staff, TA, professors, and event office can perform this action' });
    }

    req.user = user; // Attach user object to request
    next();
  } catch (error) {
    console.error('Error in requireRegistrationAuth middleware:', error);
    res.status(500).json({ message: 'Server error during authentication' });
  }
};

module.exports = requireRegistrationAuth;

