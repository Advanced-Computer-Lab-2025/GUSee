const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');

// Create notification (for testing)
router.post('/', notificationController.createNotification);

// Get notifications for a specific role
router.get('/:role', notificationController.getNotifications);

// Get unread count for a role
router.get('/:role/unread-count', notificationController.getUnreadCount);

// Mark notification as read
router.put('/:id/read', notificationController.markAsRead);

// Mark all notifications as read for a role
router.put('/:role/read-all', notificationController.markAllAsRead);

// Delete notification
router.delete('/:id', notificationController.deleteNotification);
router.get('/notifications/me',  notificationController.getMyNotifications);
router.get('/notifications/me/unread-count', notificationController.getMyUnreadCount);
router.post('/notifications/me/read-all', notificationController.markAllMyAsRead);

module.exports = router;
