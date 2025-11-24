const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const GymSession = require('../models/GymSession');
const notificationController = require('../controllers/notificationController');

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

async function sendRemindersForWindow(kind, Model, dateField, minutesBefore) {
  const now = new Date();
  const targetStart = addMinutes(now, minutesBefore);
  const targetEnd = addMinutes(targetStart, 5); // 5-minute window

  const query = {
    [dateField]: { $gte: targetStart, $lte: targetEnd },
    deleted: { $ne: true }
  };

  const events = await Model.find(query).lean();

  for (const ev of events) {
    let userIds = [];

    switch (kind) {
      case 'bazaar':
      case 'conference':
        userIds = ev.attendees || [];
        break;
      case 'trip':
        userIds = ev.participants || [];
        break;
      case 'workshop':
      case 'gymSession':
        userIds = ev.registeredUsers || [];
        break;
    }

    // Requirement 58: Send reminder notifications to registered users
    if (userIds.length > 0) {
      try {
        const notificationType = minutesBefore >= 24 * 60 ? 'event_reminder_1day' : 'event_reminder_1hour';
        const reminderText = minutesBefore >= 24 * 60 
          ? `Reminder: "${ev.name}" starts in 1 day!`
          : `Reminder: "${ev.name}" starts in 1 hour!`;
        
        const relatedEntityType = kind === 'gymSession' ? 'gymSession' : kind;
        
        await notificationController.createNotificationsForUsers(
          userIds,
          notificationType,
          'Event Reminder',
          reminderText,
          relatedEntityType,
          ev._id.toString(),
          { eventName: ev.name, eventType: kind, minutesBefore }
        );
      } catch (error) {
        console.error(`Error sending ${kind} reminder notifications:`, error);
      }
    }
  }
}

async function runEventReminderJob() {
  console.log('🕐 Running event reminder job...');
  
  // 24 hours before (1440 minutes)
  await Promise.all([
    sendRemindersForWindow('bazaar', Bazaar, 'startDate', 24 * 60),
    sendRemindersForWindow('trip', Trip, 'startDate', 24 * 60),
    sendRemindersForWindow('workshop', Workshop, 'startDate', 24 * 60),
    sendRemindersForWindow('conference', Conference, 'startDate', 24 * 60),
    sendRemindersForWindow('gymSession', GymSession, 'date', 24 * 60),
  ]);

  // 1 hour before (60 minutes)
  await Promise.all([
    sendRemindersForWindow('bazaar', Bazaar, 'startDate', 60),
    sendRemindersForWindow('trip', Trip, 'startDate', 60),
    sendRemindersForWindow('workshop', Workshop, 'startDate', 60),
    sendRemindersForWindow('conference', Conference, 'startDate', 60),
    sendRemindersForWindow('gymSession', GymSession, 'date', 60),
  ]);
  
  console.log('✅ Event reminder job completed');
}

module.exports = { runEventReminderJob };
