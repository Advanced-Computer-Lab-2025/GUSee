const EventRegistration = require('../models/EventRegistration');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const Conference = require('../models/Conference');
const mongoose = require('mongoose');

/**
 * Get total number of attendees in events with filtering options
 */
const getAttendeesReport = async (req, res) => {
  try {
    const { eventType, eventName, startDate, endDate } = req.query;

    // Build query for event registrations
    const registrationQuery = {
      status: { $in: ['registered', 'attended'] } // Only active registrations
    };

    // Filter by event type if provided
    if (eventType && eventType !== 'all') {
      registrationQuery.eventType = eventType;
    }

    // Get all matching registrations
    let registrations = await EventRegistration.find(registrationQuery)
      .populate('eventId')
      .lean();

    // Get all events to match by name and date
    const eventQueries = [];
    
    if (!eventType || eventType === 'all' || eventType === 'bazaar') {
      const bazaarQuery = {};
      if (eventName) {
        bazaarQuery.name = { $regex: eventName, $options: 'i' };
      }
      if (startDate || endDate) {
        bazaarQuery.startDate = {};
        if (startDate) bazaarQuery.startDate.$gte = new Date(startDate);
        if (endDate) bazaarQuery.startDate.$lte = new Date(endDate);
      }
      eventQueries.push({ type: 'bazaar', query: bazaarQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'trip') {
      const tripQuery = {};
      if (eventName) {
        tripQuery.name = { $regex: eventName, $options: 'i' };
      }
      if (startDate || endDate) {
        tripQuery.startDate = {};
        if (startDate) tripQuery.startDate.$gte = new Date(startDate);
        if (endDate) tripQuery.startDate.$lte = new Date(endDate);
      }
      eventQueries.push({ type: 'trip', query: tripQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'workshop') {
      const workshopQuery = {};
      if (eventName) {
        workshopQuery.name = { $regex: eventName, $options: 'i' };
      }
      if (startDate || endDate) {
        workshopQuery.startDate = {};
        if (startDate) workshopQuery.startDate.$gte = new Date(startDate);
        if (endDate) workshopQuery.startDate.$lte = new Date(endDate);
      }
      eventQueries.push({ type: 'workshop', query: workshopQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'gymSession') {
      const gymQuery = {};
      if (eventName) {
        gymQuery.type = { $regex: eventName, $options: 'i' };
      }
      if (startDate || endDate) {
        gymQuery.date = {};
        if (startDate) gymQuery.date.$gte = new Date(startDate);
        if (endDate) gymQuery.date.$lte = new Date(endDate);
      }
      eventQueries.push({ type: 'gymSession', query: gymQuery });
    }

    if (!eventType || eventType === 'all' || eventType === 'conference') {
      const conferenceQuery = {};
      if (eventName) {
        conferenceQuery.name = { $regex: eventName, $options: 'i' };
      }
      if (startDate || endDate) {
        conferenceQuery.startDate = {};
        if (startDate) conferenceQuery.startDate.$gte = new Date(startDate);
        if (endDate) conferenceQuery.startDate.$lte = new Date(endDate);
      }
      eventQueries.push({ type: 'conference', query: conferenceQuery });
    }

    // Fetch events based on queries
    const eventsMap = new Map();
    
    for (const { type, query } of eventQueries) {
      let events = [];
      
      switch (type) {
        case 'bazaar':
          events = await Bazaar.find(query).select('_id name startDate endDate').lean();
          break;
        case 'trip':
          events = await Trip.find(query).select('_id name startDate endDate').lean();
          break;
        case 'workshop':
          events = await Workshop.find(query).select('_id name startDate endDate').lean();
          break;
        case 'gymSession':
          events = await GymSession.find(query).select('_id type date time').lean();
          break;
        case 'conference':
          events = await Conference.find(query).select('_id name startDate endDate').lean();
          break;
      }
      
      events.forEach(event => {
        eventsMap.set(event._id.toString(), {
          id: event._id.toString(),
          type: type,
          name: type === 'gymSession' 
            ? `${event.type.charAt(0).toUpperCase() + event.type.slice(1)} Session`
            : event.name,
          startDate: event.startDate || event.date,
          endDate: event.endDate
        });
      });
    }

    // Filter registrations to only include events that match the filters
    const filteredRegistrations = registrations.filter(reg => {
      const eventIdStr = reg.eventId.toString();
      return eventsMap.has(eventIdStr);
    });

    // Group registrations by event
    const eventStats = new Map();

    filteredRegistrations.forEach(reg => {
      const eventIdStr = reg.eventId.toString();
      const event = eventsMap.get(eventIdStr);
      
      if (!eventStats.has(eventIdStr)) {
        eventStats.set(eventIdStr, {
          eventId: eventIdStr,
          eventName: event.name,
          eventType: event.type,
          startDate: event.startDate,
          endDate: event.endDate,
          totalAttendees: 0,
          registered: 0,
          attended: 0
        });
      }
      
      const stats = eventStats.get(eventIdStr);
      stats.totalAttendees++;
      if (reg.status === 'registered') stats.registered++;
      if (reg.status === 'attended') stats.attended++;
    });

    // Convert to array and sort by start date
    const reportData = Array.from(eventStats.values()).sort((a, b) => {
      const dateA = new Date(a.startDate);
      const dateB = new Date(b.startDate);
      return dateB - dateA; // Newest first
    });

    // Calculate totals
    const totals = {
      totalEvents: reportData.length,
      totalAttendees: reportData.reduce((sum, event) => sum + event.totalAttendees, 0),
      totalRegistered: reportData.reduce((sum, event) => sum + event.registered, 0),
      totalAttended: reportData.reduce((sum, event) => sum + event.attended, 0)
    };

    // Group by event type for summary
    const typeSummary = {};
    reportData.forEach(event => {
      if (!typeSummary[event.eventType]) {
        typeSummary[event.eventType] = {
          type: event.eventType,
          count: 0,
          attendees: 0
        };
      }
      typeSummary[event.eventType].count++;
      typeSummary[event.eventType].attendees += event.totalAttendees;
    });

    res.status(200).json({
      success: true,
      filters: {
        eventType: eventType || 'all',
        eventName: eventName || null,
        startDate: startDate || null,
        endDate: endDate || null
      },
      totals: totals,
      typeSummary: Object.values(typeSummary),
      events: reportData
    });

  } catch (err) {
    console.error('Error generating attendees report:', err);
    res.status(500).json({
      success: false,
      message: 'Server error generating report'
    });
  }
};

module.exports = {
  getAttendeesReport
};

