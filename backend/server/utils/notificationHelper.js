const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Send notifications to eligible users based on their roles
 * @param {Array} roles - Array of roles that should receive the notification
 * @param {String} type - Notification type
 * @param {String} title - Notification title
 * @param {String} message - Notification message
 * @param {String} relatedEntityType - Type of related entity (bazaar, trip, etc.)
 * @param {String} relatedEntityId - ID of related entity
 */
const sendNotificationsToUsers = async (roles, type, title, message, relatedEntityType = null, relatedEntityId = null) => {
  try {
    // Find all users with the specified roles
    const users = await User.find({ 
      role: { $in: roles },
      isVerified: true // Only send to verified users
    }).select('_id');

    if (users.length === 0) {
      console.log(`⚠️ No eligible users found for roles: ${roles.join(', ')}`);
      return;
    }

    // Create notifications for all eligible users
    const notifications = users.map(user => ({
      userId: user._id,
      type: type,
      title: title,
      message: message,
      relatedEntityType: relatedEntityType,
      relatedEntityId: relatedEntityId,
      isRead: false
    }));

    // Insert all notifications in bulk
    await Notification.insertMany(notifications);
    console.log(`✅ Created ${notifications.length} notifications for ${roles.join(', ')} users`);
    
    return notifications.length;
  } catch (error) {
    console.error('❌ Error sending notifications to users:', error);
    throw error;
  }
};

/**
 * Send notification to a specific user
 * @param {String} userId - User ID
 * @param {String} type - Notification type
 * @param {String} title - Notification title
 * @param {String} message - Notification message
 * @param {String} relatedEntityType - Type of related entity
 * @param {String} relatedEntityId - ID of related entity
 */
const sendNotificationToUser = async (userId, type, title, message, relatedEntityType = null, relatedEntityId = null) => {
  try {
    const notification = new Notification({
      userId: userId,
      type: type,
      title: title,
      message: message,
      relatedEntityType: relatedEntityType,
      relatedEntityId: relatedEntityId,
      isRead: false
    });

    await notification.save();
    console.log(`✅ Notification sent to user ${userId}: ${title}`);
    return notification;
  } catch (error) {
    console.error('❌ Error sending notification to user:', error);
    throw error;
  }
};

/**
 * Send event reminder notifications to registered users
 * @param {Array} userIds - Array of user IDs who registered for the event
 * @param {String} eventType - Type of event (bazaar, trip, etc.)
 * @param {String} eventId - Event ID
 * @param {String} eventName - Event name
 * @param {Date} eventStartDate - Event start date
 * @param {String} reminderType - '1day' or '1hour'
 */
const sendEventReminders = async (userIds, eventType, eventId, eventName, eventStartDate, reminderType) => {
  try {
    if (!userIds || userIds.length === 0) {
      return;
    }

    const reminderText = reminderType === '1day' 
      ? '1 day' 
      : reminderType === '1hour' 
        ? '1 hour' 
        : 'soon';

    const notifications = userIds.map(userId => ({
      userId: userId,
      type: reminderType === '1day' ? 'event_reminder_1day' : 'event_reminder_1hour',
      title: `Event Reminder: ${eventName}`,
      message: `Reminder: The event "${eventName}" starts in ${reminderText}. Don't forget to attend!`,
      relatedEntityType: eventType,
      relatedEntityId: eventId,
      isRead: false
    }));

    await Notification.insertMany(notifications);
    console.log(`✅ Created ${notifications.length} ${reminderType} reminder notifications for event: ${eventName}`);
    
    return notifications.length;
  } catch (error) {
    console.error('❌ Error sending event reminders:', error);
    throw error;
  }
};

module.exports = {
  sendNotificationsToUsers,
  sendNotificationToUser,
  sendEventReminders
};

