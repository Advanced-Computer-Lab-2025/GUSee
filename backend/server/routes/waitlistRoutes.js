const express = require('express');
const router = express.Router();
const {
  joinWaitlist,
  leaveWaitlist,
  getMyWaitlist,
  getEventWaitlist,
  promoteWaitlistMember,
  removeWaitlistMember,
  reorderWaitlist
} = require('../controllers/waitlistController');
const requireAuth = require('../middleware/requireAuth');
const requireEventOffice = require('../middleware/requireEventOffice');

// User routes (students, staff, TA, professors)
router.post('/:eventType/:eventId/join', requireAuth, joinWaitlist);
router.delete('/:waitlistId/leave', requireAuth, leaveWaitlist);
router.get('/my-waitlist', requireAuth, getMyWaitlist);

// Admin/Event Office routes
router.get('/:eventType/:eventId', requireAuth, requireEventOffice, getEventWaitlist);
router.post('/:waitlistId/promote', requireAuth, requireEventOffice, promoteWaitlistMember);
router.delete('/:waitlistId/remove', requireAuth, requireEventOffice, removeWaitlistMember);
router.post('/reorder', requireAuth, requireEventOffice, reorderWaitlist);

module.exports = router;

