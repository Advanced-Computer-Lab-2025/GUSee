const Notification = require('../models/Notification');
const User = require('../models/User');

const BROADCAST_ROLES = ['student', 'staff', 'events_office', 'ta', 'professor'];

function mapKindToEntityType(kind) {
  switch (kind) {
    case 'bazaar':      return 'bazaar';
    case 'trip':        return 'trip';
    case 'workshop':    return 'workshop';
    case 'conference':  return 'conference';
    case 'gymSession':  return 'gym_session';
    default:            return undefined;
  }
}

// 🔔 1) New event created → broadcast to roles
async function notifyNewEventForAllRoles({ kind, eventDoc }) {
  const entityType = mapKindToEntityType(kind);
  const start = eventDoc.startDate || eventDoc.date; // gym uses date
  const startText = start ? new Date(start).toLocaleString() : 'upcoming';

  const title = `New ${kind} added: ${eventDoc.name}`;
  const message = `A new ${kind} "${eventDoc.name}" starting on ${startText} has been added.`;

  const base = {
    type: 'event_created',
    title,
    message,
    createdBy: eventDoc.createdBy || 'events-system'
  };

  const docs = BROADCAST_ROLES.map((role) => ({
    ...base,
    recipientRole: role,
    recipientId: null, // broadcast to everyone with that role
    relatedEntity: entityType ? { type: entityType, id: eventDoc._id } : undefined
  }));

  await Notification.insertMany(docs);
}

// 🔔 2) Per-user reminder
async function notifyEventReminder({ kind, eventDoc, userId, minutesBefore }) {
  const entityType = mapKindToEntityType(kind);
  const start = eventDoc.startDate || eventDoc.date;
  const startText = start ? new Date(start).toLocaleString() : 'soon';

  const user = await User.findById(userId).select('role');
  const recipientRole = user?.role || 'student';

  const title =
    minutesBefore === 60
      ? `⏰ 1 hour reminder: ${eventDoc.name}`
      : `📅 Event tomorrow: ${eventDoc.name}`;

  const message = `Reminder: "${eventDoc.name}" (${kind}) will start at ${startText}.`;

  await Notification.create({
    type: 'event_reminder',
    title,
    message,
    recipientRole,
    recipientId: userId,
    relatedEntity: entityType ? { type: entityType, id: eventDoc._id } : undefined,
    createdBy: 'event-reminder-job'
  });
}

module.exports = {
  notifyNewEventForAllRoles,
  notifyEventReminder
};
