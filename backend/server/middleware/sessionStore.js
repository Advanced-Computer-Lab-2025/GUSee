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

// Session expiration time: 30 days (in milliseconds)
const SESSION_EXPIRATION_TIME = 30 * 24 * 60 * 60 * 1000; // 30 days

// In-memory session store with expiration
// Structure: Map<sessionId, { userData, expiresAt }>
const activeSessions = new Map();

// Cleanup expired sessions periodically (every hour)
setInterval(() => {
  const now = Date.now();
  let cleanedCount = 0;
  for (const [sessionId, session] of activeSessions.entries()) {
    if (session.expiresAt && session.expiresAt < now) {
      activeSessions.delete(sessionId);
      cleanedCount++;
    }
  }
  if (cleanedCount > 0) {
    console.log(`🧹 Cleaned up ${cleanedCount} expired sessions`);
  }
}, 60 * 60 * 1000); // Run every hour

// Helper function to store sessions (call this after successful login)
const storeSession = (sessionId, userData) => {
  const expiresAt = Date.now() + SESSION_EXPIRATION_TIME;
  activeSessions.set(sessionId, {
    userData,
    expiresAt,
    createdAt: Date.now()
  });
  console.log(`✅ Stored session: ${sessionId} for user: ${userData.email}`);
  console.log(`   Expires at: ${new Date(expiresAt).toISOString()}`);
  console.log(`   Active sessions count: ${activeSessions.size}`);
};

// Helper function to remove sessions (call this on logout)
const removeSession = (sessionId) => {
  const deleted = activeSessions.delete(sessionId);
  if (deleted) {
    console.log(`🗑️ Removed session: ${sessionId}`);
  }
};

// Helper function to get session (with expiration check and auto-refresh)
const getSession = (sessionId) => {
  const session = activeSessions.get(sessionId);
  
  if (!session) {
    return null;
  }
  
  // Check if session has expired
  const now = Date.now();
  if (session.expiresAt && session.expiresAt < now) {
    console.log(`⏰ Session expired: ${sessionId}`);
    activeSessions.delete(sessionId);
    return null;
  }
  
  // Auto-refresh session expiration on access (extend by 30 days from now)
  // This keeps active sessions alive
  session.expiresAt = now + SESSION_EXPIRATION_TIME;
  
  return session.userData;
};

// Export everything
module.exports = {
  activeSessions,
  HARDCODED_ADMINS,
  storeSession,
  removeSession,
  getSession,
  SESSION_EXPIRATION_TIME
};

