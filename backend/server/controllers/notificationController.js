const Notification = require('../models/Notification');
const { normalizeRole } = require('../utils/roleUtils');
// Create notification (for testing)
exports.createNotification = async (req, res) => {
  try {
    const notification = new Notification(req.body);
    await notification.save();

    res.status(201).json({
      message: 'Notification created successfully',
      notification
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get notifications for a specific role  → /api/notifications/:role
exports.getNotifications = async (req, res) => {
  try {
    const rawRole = req.params.role;
    const role = normalizeRole(rawRole); // "Student" -> "student"

    if (!role) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const limit = parseInt(req.query.limit || '50', 10);
    const unreadOnly = req.query.unreadOnly === 'true';

    const filter = { recipientRole: role };
    if (unreadOnly) filter.isRead = false;

    const notifications = await Notification
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({ message: 'OK', notifications });
  } catch (err) {
    console.error('Error in getNotifications:', err);
    res.status(500).json({ message: err.message });
  }
};



// Mark notification as read  → /api/notifications/:id/read
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({
      message: 'Notification marked as read',
      notification
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Mark all notifications as read for a role → /api/notifications/:role/read-all
exports.markAllAsRead = async (req, res) => {
  try {
    const { role } = req.params;

    const result = await Notification.updateMany(
      { recipientRole: role, recipientId: null, isRead: false },
      { isRead: true }
    );

    res.json({
      message: 'All notifications marked as read',
      updatedCount: result.modifiedCount
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get unread count for a role → /api/notifications/:role/unread-count
exports.getUnreadCount = async (req, res) => {
  try {
    const { role } = req.params;

    const count = await Notification.countDocuments({
      recipientRole: role,
      recipientId: null,
      isRead: false
    });

    res.json({ unreadCount: count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete notification  → /api/notifications/:id
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findByIdAndDelete(req.params.id);

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// Add these functions to your existing notificationController.js

// Get notifications for current user (based on their role)
exports.getMyNotifications = async (req, res) => {
  try {
    const userRole = req.user.role; // Assuming user info is in req.user from auth middleware
    const normalizedRole = normalizeRole(userRole);
    
    if (!normalizedRole) {
      return res.status(400).json({ message: 'Invalid user role' });
    }

    const limit = parseInt(req.query.limit || '50', 10);
    const unreadOnly = req.query.unreadOnly === 'true';

    const filter = { recipientRole: normalizedRole };
    if (unreadOnly) filter.isRead = false;

    const notifications = await Notification
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({ message: 'OK', notifications });
  } catch (err) {
    console.error('Error in getMyNotifications:', err);
    res.status(500).json({ message: err.message });
  }
};

// Get unread count for current user
exports.getMyUnreadCount = async (req, res) => {
  try {
    const userRole = req.user.role;
    const normalizedRole = normalizeRole(userRole);

    if (!normalizedRole) {
      return res.status(400).json({ message: 'Invalid user role' });
    }

    const count = await Notification.countDocuments({
      recipientRole: normalizedRole,
      isRead: false
    });

    res.json({ unreadCount: count });
  } catch (error) {
    console.error('Error in getMyUnreadCount:', error);
    res.status(500).json({ message: error.message });
  }
};

// Mark all notifications as read for current user
exports.markAllMyAsRead = async (req, res) => {
  try {
    const userRole = req.user.role;
    const normalizedRole = normalizeRole(userRole);

    if (!normalizedRole) {
      return res.status(400).json({ message: 'Invalid user role' });
    }

    const result = await Notification.updateMany(
      { recipientRole: normalizedRole, isRead: false },
      { isRead: true }
    );

    res.json({
      message: 'All your notifications marked as read',
      updatedCount: result.modifiedCount
    });
  } catch (error) {
    console.error('Error in markAllMyAsRead:', error);
    res.status(500).json({ message: error.message });
  }
};