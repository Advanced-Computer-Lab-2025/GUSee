const Notification = require('../models/Notification');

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

// Get notifications for a specific role
exports.getNotifications = async (req, res) => {
  try {
    const { role } = req.params;
    const { limit = 50, unreadOnly = false } = req.query;

    let filter = { recipientRole: role };
    if (unreadOnly === 'true') {
      filter.isRead = false;
    }

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      message: 'Notifications fetched successfully',
      notifications
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Mark notification as read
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

// Mark all notifications as read for a role
exports.markAllAsRead = async (req, res) => {
  try {
    const { role } = req.params;

    const result = await Notification.updateMany(
      { recipientRole: role, isRead: false },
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

// Get unread count for a role
exports.getUnreadCount = async (req, res) => {
  try {
    const { role } = req.params;

    const count = await Notification.countDocuments({
      recipientRole: role,
      isRead: false
    });

    res.json({
      unreadCount: count
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete notification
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
