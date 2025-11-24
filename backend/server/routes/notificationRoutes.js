const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const requireLogin = require('../middleware/requireLogin');

// All notification routes require authentication
router.use(requireLogin);

// Get user's notifications
router.get('/', notificationController.getUserNotifications);

// Get unread notification count
router.get('/unread-count', notificationController.getUnreadCount);

// Mark notification as read
router.put('/:notificationId/read', notificationController.markAsRead);

// Mark all notifications as read
router.put('/read-all', notificationController.markAllAsRead);

// Delete a notification
router.delete('/:notificationId', notificationController.deleteNotification);

module.exports = router;
