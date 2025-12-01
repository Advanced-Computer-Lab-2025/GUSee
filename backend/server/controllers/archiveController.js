const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const Conference = require('../models/Conference');
const mongoose = require('mongoose');

/**
 * Archive an event (Event Office only)
 */
const archiveEvent = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    // Validate event type
    const allowedTypes = ['bazaar', 'trip', 'workshop', 'gymSession', 'conference'];
    if (!allowedTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid event type. Allowed types: ${allowedTypes.join(', ')}`
      });
    }

    // Validate event ID
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event ID format'
      });
    }

    // Get the appropriate model
    let EventModel;
    switch (eventType) {
      case 'bazaar':
        EventModel = Bazaar;
        break;
      case 'trip':
        EventModel = Trip;
        break;
      case 'workshop':
        EventModel = Workshop;
        break;
      case 'gymSession':
        EventModel = GymSession;
        break;
      case 'conference':
        EventModel = Conference;
        break;
    }

    // Find the event
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if event has already passed
    const now = new Date();
    const endDateSource = event.endDate || event.date || event.startDate;
    if (!endDateSource) {
      return res.status(400).json({
        success: false,
        message: 'Cannot determine event end date for archiving'
      });
    }

    const eventEndDate = new Date(endDateSource);
    if (isNaN(eventEndDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event end date. Cannot archive this event.'
      });
    }

    if (eventEndDate > now) {
      return res.status(400).json({
        success: false,
        message: 'Cannot archive an event that has not yet ended'
      });
    }

    if (event.archived) {
      return res.status(400).json({
        success: false,
        message: 'Event is already archived'
      });
    }

    // Archive the event
    event.archived = true;
    event.archivedAt = new Date();
    await event.save();

    console.log(`✅ Event archived: ${eventType} ${eventId} (${event.name || event.type || 'Event'})`);

    res.status(200).json({
      success: true,
      message: 'Event archived successfully',
      event: {
        id: event._id,
        name: event.name || event.type || 'Event',
        archived: event.archived,
        archivedAt: event.archivedAt
      }
    });

  } catch (err) {
    console.error('Error archiving event:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during archiving'
    });
  }
};

/**
 * Unarchive an event (Event Office only)
 */
const unarchiveEvent = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    // Validate event type
    const allowedTypes = ['bazaar', 'trip', 'workshop', 'gymSession', 'conference'];
    if (!allowedTypes.includes(eventType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid event type. Allowed types: ${allowedTypes.join(', ')}`
      });
    }

    // Validate event ID
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event ID format'
      });
    }

    // Get the appropriate model
    let EventModel;
    switch (eventType) {
      case 'bazaar':
        EventModel = Bazaar;
        break;
      case 'trip':
        EventModel = Trip;
        break;
      case 'workshop':
        EventModel = Workshop;
        break;
      case 'gymSession':
        EventModel = GymSession;
        break;
      case 'conference':
        EventModel = Conference;
        break;
    }

    // Find the event
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (!event.archived) {
      return res.status(400).json({
        success: false,
        message: 'Event is not archived'
      });
    }

    // Unarchive the event
    event.archived = false;
    event.archivedAt = null;
    await event.save();

    console.log(`✅ Event unarchived: ${eventType} ${eventId} (${event.name || event.type || 'Event'})`);

    res.status(200).json({
      success: true,
      message: 'Event unarchived successfully',
      event: {
        id: event._id,
        name: event.name || event.type || 'Event',
        archived: event.archived
      }
    });

  } catch (err) {
    console.error('Error unarchiving event:', err);
    res.status(500).json({
      success: false,
      message: 'Server error during unarchiving'
    });
  }
};

module.exports = {
  archiveEvent,
  unarchiveEvent
};

