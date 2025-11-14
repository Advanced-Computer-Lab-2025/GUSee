const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const GymSession = require('../models/GymSession');
const { notifyEventReminder } = require('../controllers/eventNotification');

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

    for (const uid of userIds) {
      await notifyEventReminder({
        kind,
        eventDoc: ev,
        userId: uid,
        minutesBefore
      }).catch(err => console.error('Reminder error:', err.message));
    }
  }
}

async function runEventReminderJob() {
  // 24 hours before
  await Promise.all([
    sendRemindersForWindow('bazaar', Bazaar, 'startDate', 1),
    sendRemindersForWindow('trip', Trip, 'startDate', 24 * 60),
    sendRemindersForWindow('workshop', Workshop, 'startDate', 24 * 60),
    sendRemindersForWindow('conference', Conference, 'startDate', 24 * 60),
    sendRemindersForWindow('gymSession', GymSession, 'date', 24 * 60),
  ]);

  // 1 hour before
  await Promise.all([
    sendRemindersForWindow('bazaar', Bazaar, 'startDate', 60),
    sendRemindersForWindow('trip', Trip, 'startDate', 60),
    sendRemindersForWindow('workshop', Workshop, 'startDate', 60),
    sendRemindersForWindow('conference', Conference, 'startDate', 60),
    sendRemindersForWindow('gymSession', GymSession, 'date', 60),
  ]);
}

module.exports = { runEventReminderJob };
