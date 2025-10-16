const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { storeSession, HARDCODED_ADMINS } = require('../middleware/requireAdmin');

// Hardcoded admin passwords (add this to your auth.js)
const HARDCODED_ADMIN_PASSWORDS = {
  'admin@guc.edu.eg': 'admin123',
  'events@guc.edu.eg': 'events123'
};

// Admin login endpoint
router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log('Admin login attempt:', email);

    // Check hardcoded admins
    const admin = HARDCODED_ADMINS[email];
    if (!admin) {
      return res.status(400).json({ message: 'Invalid admin credentials' });
    }

    // Check password
    if (password !== HARDCODED_ADMIN_PASSWORDS[email]) {
      return res.status(400).json({ message: 'Invalid admin credentials' });
    }

    // Generate session
    const sessionId = crypto.randomBytes(32).toString('hex');
    
    // Store session
    storeSession(sessionId, {
      email: admin.email,
      role: admin.role,
      firstName: admin.firstName,
      lastName: admin.lastName
    });

    console.log('Admin login successful, session stored:', sessionId);
    console.log('Total active sessions:', require('../middleware/requireAdmin').activeSessions?.size);

    res.json({
      message: 'Admin login successful',
      user: admin,
      sessionId: sessionId
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add this debug endpoint to check sessions
router.get('/debug-sessions', (req, res) => {
  const { activeSessions } = require('../middleware/requireAdmin');
  
  const sessions = [];
  activeSessions.forEach((value, key) => {
    sessions.push({
      sessionId: key,
      user: value
    });
  });

  res.json({
    totalSessions: activeSessions.size,
    sessions: sessions
  });
});

module.exports = router;