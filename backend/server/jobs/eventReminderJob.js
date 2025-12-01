const EventRegistration = require('../models/EventRegistration');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Conference = require('../models/Conference');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const { sendEventReminders } = require('../utils/notificationHelper');

/**
 * Check for events starting in 1 day and send reminders to registered users
 */
const checkAndSend1DayReminders = async () => {
  try {
    const now = new Date();
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now
    const oneDayFromNowPlus1Hour = new Date(oneDayFromNow.getTime() + 60 * 60 * 1000); // 1 hour buffer

    console.log(`🔔 [1-Day Reminder Job] Checking for events starting between ${oneDayFromNow.toISOString()} and ${oneDayFromNowPlus1Hour.toISOString()}`);

    // Check bazaars (if any user registrations exist for bazaars)
    const bazaars = await Bazaar.find({
      startDate: {
        $gte: oneDayFromNow,
        $lte: oneDayFromNowPlus1Hour
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const bazaar of bazaars) {
      // Get all registrations for this bazaar (use registeredBy and 'registered' status)
      const registrations = await EventRegistration.find({
        eventType: 'bazaar',
        eventId: bazaar._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'bazaar', bazaar._id, bazaar.name, bazaar.startDate, '1day');
      }
    }

    // Check trips
    const trips = await Trip.find({
      startDate: {
        $gte: oneDayFromNow,
        $lte: oneDayFromNowPlus1Hour
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const trip of trips) {
      const registrations = await EventRegistration.find({
        eventType: 'trip',
        eventId: trip._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'trip', trip._id, trip.name, trip.startDate, '1day');
      }
    }

    // Check conferences
    const conferences = await Conference.find({
      startDate: {
        $gte: oneDayFromNow,
        $lte: oneDayFromNowPlus1Hour
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const conference of conferences) {
      const registrations = await EventRegistration.find({
        eventType: 'conference',
        eventId: conference._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'conference', conference._id, conference.name, conference.startDate, '1day');
      }
    }

    // Check workshops
    const workshops = await Workshop.find({
      startDate: {
        $gte: oneDayFromNow,
        $lte: oneDayFromNowPlus1Hour
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const workshop of workshops) {
      const registrations = await EventRegistration.find({
        eventType: 'workshop',
        eventId: workshop._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'workshop', workshop._id, workshop.name, workshop.startDate, '1day');
      }
    }

    // Check gym sessions
    const gymSessions = await GymSession.find({
      date: {
        $gte: oneDayFromNow,
        $lte: oneDayFromNowPlus1Hour
      },
      status: 'upcoming'
    });

    for (const session of gymSessions) {
      // Parse time and create full datetime
      const [hours, minutes] = session.time.split(':').map(Number);
      const sessionDateTime = new Date(session.date);
      sessionDateTime.setHours(hours, minutes, 0, 0);

      // Check if session starts in approximately 1 day
      const timeDiff = sessionDateTime.getTime() - now.getTime();
      const hoursDiff = timeDiff / (1000 * 60 * 60);
      
      if (hoursDiff >= 23 && hoursDiff <= 25) { // Within 23-25 hours
        const registrations = await EventRegistration.find({
          eventType: 'gymSession',
          eventId: session._id,
          status: 'registered'
        }).select('registeredBy');

        if (registrations.length > 0) {
          const userIds = registrations.map(r => r.registeredBy);
          const sessionName = `${session.type.charAt(0).toUpperCase() + session.type.slice(1)} Session`;
          await sendEventReminders(userIds, 'gymSession', session._id, sessionName, sessionDateTime, '1day');
        }
      }
    }

    console.log(`✅ [1-Day Reminder Job] Completed`);
  } catch (error) {
    console.error('❌ [1-Day Reminder Job] Error:', error);
  }
};

/**
 * Check for events starting in 1 hour and send reminders to registered users
 */
const checkAndSend1HourReminders = async () => {
  try {
    const now = new Date();
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
    const oneHourFromNowPlus10Min = new Date(oneHourFromNow.getTime() + 10 * 60 * 1000); // 10 min buffer

    console.log(`🔔 [1-Hour Reminder Job] Checking for events starting between ${oneHourFromNow.toISOString()} and ${oneHourFromNowPlus10Min.toISOString()}`);

    // Check bazaars (user registrations if present)
    const bazaars = await Bazaar.find({
      startDate: {
        $gte: oneHourFromNow,
        $lte: oneHourFromNowPlus10Min
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const bazaar of bazaars) {
      const registrations = await EventRegistration.find({
        eventType: 'bazaar',
        eventId: bazaar._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'bazaar', bazaar._id, bazaar.name, bazaar.startDate, '1hour');
      }
    }

    // Check trips
    const trips = await Trip.find({
      startDate: {
        $gte: oneHourFromNow,
        $lte: oneHourFromNowPlus10Min
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const trip of trips) {
      const registrations = await EventRegistration.find({
        eventType: 'trip',
        eventId: trip._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'trip', trip._id, trip.name, trip.startDate, '1hour');
      }
    }

    // Check conferences
    const conferences = await Conference.find({
      startDate: {
        $gte: oneHourFromNow,
        $lte: oneHourFromNowPlus10Min
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const conference of conferences) {
      const registrations = await EventRegistration.find({
        eventType: 'conference',
        eventId: conference._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'conference', conference._id, conference.name, conference.startDate, '1hour');
      }
    }

    // Check workshops
    const workshops = await Workshop.find({
      startDate: {
        $gte: oneHourFromNow,
        $lte: oneHourFromNowPlus10Min
      },
      status: { $in: ['upcoming', 'approved'] }
    });

    for (const workshop of workshops) {
      const registrations = await EventRegistration.find({
        eventType: 'workshop',
        eventId: workshop._id,
        status: 'registered'
      }).select('registeredBy');

      if (registrations.length > 0) {
        const userIds = registrations.map(r => r.registeredBy);
        await sendEventReminders(userIds, 'workshop', workshop._id, workshop.name, workshop.startDate, '1hour');
      }
    }

    // Check gym sessions
    const gymSessions = await GymSession.find({
      date: {
        $gte: oneHourFromNow,
        $lte: oneHourFromNowPlus10Min
      },
      status: 'upcoming'
    });

    for (const session of gymSessions) {
      // Parse time and create full datetime
      const [hours, minutes] = session.time.split(':').map(Number);
      const sessionDateTime = new Date(session.date);
      sessionDateTime.setHours(hours, minutes, 0, 0);

      // Check if session starts in approximately 1 hour
      const timeDiff = sessionDateTime.getTime() - now.getTime();
      const minutesDiff = timeDiff / (1000 * 60);
      
      if (minutesDiff >= 50 && minutesDiff <= 70) { // Within 50-70 minutes
        const registrations = await EventRegistration.find({
          eventType: 'gymSession',
          eventId: session._id,
          status: 'registered'
        }).select('registeredBy');

        if (registrations.length > 0) {
          const userIds = registrations.map(r => r.registeredBy);
          const sessionName = `${session.type.charAt(0).toUpperCase() + session.type.slice(1)} Session`;
          await sendEventReminders(userIds, 'gymSession', session._id, sessionName, sessionDateTime, '1hour');
        }
      }
    }

    console.log(`✅ [1-Hour Reminder Job] Completed`);
  } catch (error) {
    console.error('❌ [1-Hour Reminder Job] Error:', error);
  }
};

/**
 * Run both reminder checks
 */
const runEventReminderJob = async () => {
  await Promise.all([
    checkAndSend1DayReminders(),
    checkAndSend1HourReminders()
  ]);
};

module.exports = {
  checkAndSend1DayReminders,
  checkAndSend1HourReminders,
  runEventReminderJob
};

