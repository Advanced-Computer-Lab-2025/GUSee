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
    console.log(`🔔 [createNotificationsForAllUsers] Creating notifications for all users:`, { type, title });
    const users = await User.find({ status: 'active' }).select('_id');
    const userIds = users.map(user => user._id);
    
    console.log(`🔔 [createNotificationsForAllUsers] Found ${userIds.length} active users`);
    
    if (userIds.length > 0) {
      const result = await exports.createNotificationsForUsers(userIds, type, title, message, relatedEntityType, relatedEntityId, metadata);
      console.log(`✅ [createNotificationsForAllUsers] Created ${result.length} notifications`);
      return result;
    }
    console.log('⚠️ [createNotificationsForAllUsers] No active users found');
    return [];
  } catch (error) {
    console.error('❌ [createNotificationsForAllUsers] Error creating notifications for all users:', error);
    throw error;
  }
};

/**
 * Get notifications for a user
 */
exports.getUserNotifications = async (req, res) => {
  try {
    const userId = req.user?._id;
    
    if (!userId) {
      console.error('❌ [getUserNotifications] No user ID found in request');
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    console.log('🔔 [getUserNotifications] Fetching notifications for user:', userId, 'Type:', typeof userId);
    const { limit = 50, skip = 0, unreadOnly = false } = req.query;
    
    // Handle hardcoded admin IDs (strings) vs database user IDs (ObjectIds)
    const mongoose = require('mongoose');
    let queryUserId;
    
    // Convert userId to string for comparison
    const userIdString = userId.toString();
    
    if (userIdString === 'admin-user' || userIdString === 'event-office-user') {
      // Hardcoded admin - return empty notifications since they don't have notifications in DB
      console.log('⚠️ [getUserNotifications] Hardcoded admin user, returning empty notifications');
      return res.json({
        notifications: [],
        unreadCount: 0,
        total: 0
      });
    } else {
      // Database user - handle both ObjectId instances and strings
      try {
        // If userId is already an ObjectId instance, use it directly
        if (userId instanceof mongoose.Types.ObjectId) {
          queryUserId = userId;
        } else if (mongoose.isValidObjectId && mongoose.isValidObjectId(userId)) {
          // Mongoose 6+ uses isValidObjectId
          queryUserId = new mongoose.Types.ObjectId(userId);
        } else if (mongoose.Types.ObjectId.isValid && mongoose.Types.ObjectId.isValid(userId)) {
          // Mongoose 5 and below
          queryUserId = new mongoose.Types.ObjectId(userId);
        } else {
          // Try to use as-is (might already be ObjectId)
          queryUserId = userId;
        }
      } catch (err) {
        console.error('❌ [getUserNotifications] Invalid userId format:', userId, 'Error:', err.message);
        return res.status(400).json({ error: 'Invalid user ID format' });
      }
    }
    
    const query = { userId: queryUserId };
    if (unreadOnly === 'true') {
      query.isRead = false;
    }
    
    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .lean();
    
    const unreadCount = await Notification.countDocuments({ userId: queryUserId, isRead: false });
    
    console.log(`✅ [getUserNotifications] Found ${notifications.length} notifications, ${unreadCount} unread for user ${userId}`);
    
    res.json({
      notifications,
      unreadCount,
      total: notifications.length
    });
  } catch (error) {
    console.error('❌ [getUserNotifications] Error fetching notifications:', error);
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
    const userId = req.user?._id;
    
    if (!userId) {
      console.error('❌ [getUnreadCount] No user ID found in request');
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    // Handle hardcoded admin IDs (strings) vs database user IDs (ObjectIds)
    const mongoose = require('mongoose');
    const userIdString = userId.toString();
    
    if (userIdString === 'admin-user' || userIdString === 'event-office-user') {
      // Hardcoded admin - return zero count
      return res.json({ unreadCount: 0 });
    }
    
    // Handle both ObjectId instances and strings
    let queryUserId;
    try {
      // If userId is already an ObjectId instance, use it directly
      if (userId instanceof mongoose.Types.ObjectId) {
        queryUserId = userId;
      } else if (mongoose.isValidObjectId && mongoose.isValidObjectId(userId)) {
        // Mongoose 6+ uses isValidObjectId
        queryUserId = new mongoose.Types.ObjectId(userId);
      } else if (mongoose.Types.ObjectId.isValid && mongoose.Types.ObjectId.isValid(userId)) {
        // Mongoose 5 and below
        queryUserId = new mongoose.Types.ObjectId(userId);
      } else {
        // Try to use as-is (might already be ObjectId)
        queryUserId = userId;
      }
    } catch (err) {
      console.error('❌ [getUnreadCount] Invalid userId format:', userId, 'Error:', err.message);
      return res.status(400).json({ error: 'Invalid user ID format' });
    }
    
    console.log('🔔 [getUnreadCount] Getting unread count for user:', userId);
    const count = await Notification.countDocuments({ userId: queryUserId, isRead: false });
    console.log(`✅ [getUnreadCount] User ${userId} has ${count} unread notifications`);
    
    res.json({ unreadCount: count });
  } catch (error) {
    console.error('❌ [getUnreadCount] Error getting unread count:', error);
    res.status(500).json({ error: error.message });
  }
};

