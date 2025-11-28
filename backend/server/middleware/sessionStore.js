// Shared session store for all middleware
// This allows requireLogin and requireAdmin to share the same session data

const HARDCODED_ADMINS = {
  'admin@guc.edu.eg': {
    // Use a valid 24-char hex string so Mongoose can cast to ObjectId when needed
    _id: '000000000000000000000001',
    firstName: 'System',
    lastName: 'Administrator',
    email: 'admin@guc.edu.eg',
    role: 'admin',
    status: 'active'
  },
  'events@guc.edu.eg': {
    // Use a valid 24-char hex string so Mongoose can cast to ObjectId when needed
    _id: '000000000000000000000002', 
    firstName: 'Event',
    lastName: 'Office',
    email: 'events@guc.edu.eg',
    role: 'event_office',
    status: 'active'
  }
};

// In-memory session store (for development without DB)
const activeSessions = new Map();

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

// Helper function to get session
const getSession = (sessionId) => {
  return activeSessions.get(sessionId);
};

// Export everything
module.exports = {
  activeSessions,
  HARDCODED_ADMINS,
  storeSession,
  removeSession,
  getSession
};

