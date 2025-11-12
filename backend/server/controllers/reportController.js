const Registration = require('../models/Registration');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');

const EVENT_MODELS = {
  bazaar: Bazaar,
  trip: Trip,
  workshop: Workshop,
  conference: Conference
};

const REGISTRATION_ARRAY_FALLBACK = {
  bazaar: 'attendees',
  trip: 'participants',
  workshop: 'registeredUsers',
  conference: 'attendees'
};

const TITLE_BY_KIND = {
  bazaar: 'Bazaar',
  trip: 'Trip',
  workshop: 'Workshop',
  conference: 'Conference'
};

const roundToOneDecimal = (value) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return Math.round(value * 10) / 10;
};

/**
 * Build attendance report shared by admin and events office roles.
 * Accepts optional query params:
 *  - kind: restrict to single event kind
 *  - includeDeleted=true to include soft-deleted events
 */
const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getAttendanceReport = async (req, res) => {
  try {
    const { kind, includeDeleted, search, dateFrom, dateTo } = req.query;
    const allowedKinds = Object.keys(EVENT_MODELS);

    if (kind && !allowedKinds.includes(kind)) {
      return res.status(400).json({
        message: `Invalid kind "${kind}". Expected one of: ${allowedKinds.join(', ')}`
      });
    }

    const startDateFrom = parseDate(dateFrom);
    const startDateTo = parseDate(dateTo);

    if (dateFrom && !startDateFrom) {
      return res.status(400).json({ message: `Invalid dateFrom value "${dateFrom}"` });
    }

    if (dateTo && !startDateTo) {
      return res.status(400).json({ message: `Invalid dateTo value "${dateTo}"` });
    }

    const kindsToProcess = kind ? [kind] : allowedKinds;
    const includeDeletedEvents = String(includeDeleted).toLowerCase() === 'true';

    // Aggregate registrations grouped by event/kind
    const pipeline = [];
    if (kind) {
      pipeline.push({ $match: { kind } });
    }

    pipeline.push({
      $group: {
        _id: { kind: '$kind', eventId: '$eventId' },
        totalRegistrations: { $sum: 1 },
        uniqueUsers: { $addToSet: '$userId' },
        uniqueEmails: { $addToSet: '$email' },
        paidRegistrations: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'completed'] }, 1, 0]
          }
        },
        firstRegistration: { $min: '$createdAt' },
        lastRegistration: { $max: '$createdAt' }
      }
    });

    const registrationStats = await Registration.aggregate(pipeline);

    const statsLookup = new Map();
    registrationStats.forEach((entry) => {
      const entryKind = entry?._id?.kind;
      const eventId = entry?._id?.eventId;
      if (!entryKind || !eventId) {
        return;
      }
      const key = `${entryKind}:${eventId.toString()}`;
      statsLookup.set(key, {
        key,
        kind: entryKind,
        eventId: eventId.toString(),
        totalRegistrations: entry.totalRegistrations || 0,
        uniqueRegistrants: Array.isArray(entry.uniqueUsers) ? entry.uniqueUsers.length : 0,
        uniqueEmails: Array.isArray(entry.uniqueEmails) ? entry.uniqueEmails.length : 0,
        paidRegistrations: entry.paidRegistrations || 0,
        firstRegistration: entry.firstRegistration || null,
        lastRegistration: entry.lastRegistration || null
      });
    });

    const eventsReport = [];
    const summaryByKind = {};
    let overallAttendees = 0;

    for (const currentKind of kindsToProcess) {
      const Model = EVENT_MODELS[currentKind];
      if (!Model) continue;

      const findFilter = includeDeletedEvents ? {} : { deleted: { $ne: true } };

      if (search && search.trim() !== '') {
        findFilter.name = { $regex: search.trim(), $options: 'i' };
      }

      if (startDateFrom || startDateTo) {
        findFilter.startDate = {};
        if (startDateFrom) {
          findFilter.startDate.$gte = startDateFrom;
        }
        if (startDateTo) {
          findFilter.startDate.$lte = startDateTo;
        }
      }
      const events = await Model.find(findFilter)
        .select('name startDate endDate status capacity location registrationDeadline deleted attendees participants registeredUsers allowedRoles')
        .lean();

      summaryByKind[currentKind] = summaryByKind[currentKind] || {
        label: TITLE_BY_KIND[currentKind] || currentKind,
        events: 0,
        attendees: 0
      };

      events.forEach((eventDoc) => {
        const eventId = eventDoc._id.toString();
        const key = `${currentKind}:${eventId}`;
        const stat = statsLookup.get(key);

        const fallbackField = REGISTRATION_ARRAY_FALLBACK[currentKind];
        const fallbackCount = fallbackField && Array.isArray(eventDoc[fallbackField])
          ? eventDoc[fallbackField].length
          : 0;

        const totalRegistrations = stat
          ? stat.totalRegistrations
          : fallbackCount;

        const uniqueRegistrants = stat
          ? stat.uniqueRegistrants
          : fallbackCount;

        const capacity = typeof eventDoc.capacity === 'number' ? eventDoc.capacity : null;
        const capacityUtilization = capacity && capacity > 0
          ? roundToOneDecimal((totalRegistrations / capacity) * 100)
          : null;

        eventsReport.push({
          eventId,
          kind: currentKind,
          kindLabel: TITLE_BY_KIND[currentKind] || currentKind,
          eventName: eventDoc.name,
          startDate: eventDoc.startDate || null,
          endDate: eventDoc.endDate || null,
          location: eventDoc.location || null,
          status: eventDoc.status || null,
          capacity,
          totalRegistrations,
          uniqueRegistrants,
          uniqueEmails: stat ? stat.uniqueEmails : null,
          paidRegistrations: stat ? stat.paidRegistrations : null,
          registrationWindow: stat
            ? {
                first: stat.firstRegistration,
                last: stat.lastRegistration
              }
            : null,
          capacityUtilization,
          hasBeenDeleted: Boolean(eventDoc.deleted)
        });

        summaryByKind[currentKind].events += 1;
        summaryByKind[currentKind].attendees += totalRegistrations;
        overallAttendees += totalRegistrations;

        if (stat) {
          statsLookup.delete(key);
        }
      });
    }

    // Remaining stats represent registrations for events that no longer exist or are filtered out
    const missingEvents = Array.from(statsLookup.values()).map((stat) => ({
      eventId: stat.eventId,
      kind: stat.kind,
      kindLabel: TITLE_BY_KIND[stat.kind] || stat.kind,
      totalRegistrations: stat.totalRegistrations,
      uniqueRegistrants: stat.uniqueRegistrants,
      uniqueEmails: stat.uniqueEmails,
      paidRegistrations: stat.paidRegistrations,
      registrationWindow: {
        first: stat.firstRegistration,
        last: stat.lastRegistration
      },
      note: 'Event record not found (possibly deleted or archived outside the current filters)'
    }));

    eventsReport.sort((a, b) => b.totalRegistrations - a.totalRegistrations);

    const response = {
      generatedAt: new Date().toISOString(),
      summary: {
        totalEvents: eventsReport.length,
        overallAttendees,
        byType: summaryByKind
      },
      events: eventsReport,
      missingEvents: (search || startDateFrom || startDateTo) ? [] : missingEvents
    };

    return res.json(response);
  } catch (error) {
    console.error('❌ Error generating attendance report:', error);
    return res.status(500).json({
      message: 'Failed to generate attendance report',
      error: error.message
    });
  }
};

module.exports = {
  getAttendanceReport
};

