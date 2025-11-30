const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification
} = require('../controllers/notificationController');
const requireAuth = require('../middleware/requireAuth');

// All notification routes require authentication
router.get('/my-notifications', requireAuth, getMyNotifications);
router.get('/unread-count', requireAuth, getUnreadCount);
router.post('/:notificationId/read', requireAuth, markAsRead);
router.post('/mark-all-read', requireAuth, markAllAsRead);
router.delete('/:notificationId', requireAuth, deleteNotification);

module.exports = router;

