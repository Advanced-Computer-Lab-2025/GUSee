const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Create a notification for a single user
 */
exports.createNotification = async (userId, type, title, message, relatedEntityType = null, relatedEntityId = null, metadata = {}) => {
  try {
    const notification = new Notification({
      userId,
      type,
      title,
      message,
      relatedEntityType,
      relatedEntityId,
      metadata
    });
    await notification.save();
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

/**
 * Create notifications for multiple users
 */
exports.createNotificationsForUsers = async (userIds, type, title, message, relatedEntityType = null, relatedEntityId = null, metadata = {}) => {
  try {
    const notifications = userIds.map(userId => ({
      userId,
      type,
      title,
      message,
      relatedEntityType,
      relatedEntityId,
      metadata,
      createdAt: new Date(),
      updatedAt: new Date()
    }));
    
    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }
    return notifications;
  } catch (error) {
    console.error('Error creating bulk notifications:', error);
    throw error;
  }
};

/**
 * Create notifications for all users with specific roles
 */
exports.createNotificationsForRoles = async (roles, type, title, message, relatedEntityType = null, relatedEntityId = null, metadata = {}) => {
  try {
    const users = await User.find({ 
      role: { $in: roles },
      status: 'active'
    }).select('_id');
    
    const userIds = users.map(user => user._id);
    
    if (userIds.length > 0) {
      return await this.createNotificationsForUsers(userIds, type, title, message, relatedEntityType, relatedEntityId, metadata);
    }
    return [];
  } catch (error) {
    console.error('Error creating notifications for roles:', error);
    throw error;
  }
};

/**
 * Create notifications for all active users
 */
exports.createNotificationsForAllUsers = async (type, title, message, relatedEntityType = null, relatedEntityId = null, metadata = {}) => {
  try {
    const users = await User.find({ status: 'active' }).select('_id');
    const userIds = users.map(user => user._id);
    
    if (userIds.length > 0) {
      return await this.createNotificationsForUsers(userIds, type, title, message, relatedEntityType, relatedEntityId, metadata);
    }
    return [];
  } catch (error) {
    console.error('Error creating notifications for all users:', error);
    throw error;
  }
};

/**
 * Get notifications for a user
 */
exports.getUserNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 50, skip = 0, unreadOnly = false } = req.query;
    
    const query = { userId };
    if (unreadOnly === 'true') {
      query.isRead = false;
    }
    
    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .lean();
    
    const unreadCount = await Notification.countDocuments({ userId, isRead: false });
    
    res.json({
      notifications,
      unreadCount,
      total: notifications.length
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Mark notification as read
 */
exports.markAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const { notificationId } = req.params;
    
    const notification = await Notification.findOne({ _id: notificationId, userId });
    
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
    
    res.json({ message: 'Notification marked as read', notification });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Mark all notifications as read for a user
 */
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    
    await Notification.updateMany(
      { userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Delete a notification
 */
exports.deleteNotification = async (req, res) => {
  try {
    const userId = req.user._id;
    const { notificationId } = req.params;
    
    const notification = await Notification.findOneAndDelete({ _id: notificationId, userId });
    
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    
    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Get unread notification count
 */
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user._id;
    const count = await Notification.countDocuments({ userId, isRead: false });
    res.json({ unreadCount: count });
  } catch (error) {
    console.error('Error getting unread count:', error);
    res.status(500).json({ error: error.message });
  }
};