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
    console.log(`🔍 [ARCHIVE] Looking for ${eventType} with ID: ${eventId}`);
    const event = await EventModel.findById(eventId);
    if (!event) {
      console.log(`❌ [ARCHIVE] Event not found: ${eventType} ${eventId}`);
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    console.log(`✅ [ARCHIVE] Event found: ${event.name || event.type || 'Event'}`);

    // Check if event has already passed
    const now = new Date();
    const endDateSource = event.endDate || event.date || event.startDate;
    console.log(`📅 [ARCHIVE] End date source:`, endDateSource);
    
    if (!endDateSource) {
      console.log(`❌ [ARCHIVE] No end date found for event`);
      return res.status(400).json({
        success: false,
        message: 'Cannot determine event end date for archiving'
      });
    }

    const eventEndDate = new Date(endDateSource);
    if (isNaN(eventEndDate.getTime())) {
      console.log(`❌ [ARCHIVE] Invalid end date:`, endDateSource);
      return res.status(400).json({
        success: false,
        message: 'Invalid event end date. Cannot archive this event.'
      });
    }

    console.log(`📅 [ARCHIVE] Event end date: ${eventEndDate}, Now: ${now}`);
    if (eventEndDate > now) {
      console.log(`❌ [ARCHIVE] Event has not ended yet`);
      return res.status(400).json({
        success: false,
        message: 'Cannot archive an event that has not yet ended'
      });
    }

    if (event.archived) {
      console.log(`❌ [ARCHIVE] Event is already archived`);
      return res.status(400).json({
        success: false,
        message: 'Event is already archived'
      });
    }

    // Archive the event
    console.log(`📦 [ARCHIVE] Archiving event...`);
    
    // Use findByIdAndUpdate to avoid validation errors with invalid createdBy values
    // Some events have createdBy as "event-office-placeholder" which isn't a valid ObjectId
    const updateResult = await EventModel.findByIdAndUpdate(
      eventId,
      {
        $set: {
          archived: true,
          archivedAt: new Date(),
          updatedAt: new Date()
        }
      },
      {
        new: true, // Return updated document
        runValidators: false // Skip validation to avoid errors with invalid createdBy values
      }
    );
    
    if (!updateResult) {
      console.log(`❌ [ARCHIVE] Failed to update event: ${eventType} ${eventId}`);
      return res.status(500).json({
        success: false,
        message: 'Failed to archive event'
      });
    }
    
    console.log(`✅ [ARCHIVE] Event archived successfully:`, {
      id: updateResult._id,
      archived: updateResult.archived,
      archivedAt: updateResult.archivedAt
    });

    console.log(`✅ Event archived: ${eventType} ${eventId} (${updateResult.name || updateResult.type || 'Event'})`);

    res.status(200).json({
      success: true,
      message: 'Event archived successfully',
      event: {
        id: updateResult._id,
        name: updateResult.name || updateResult.type || 'Event',
        archived: updateResult.archived,
        archivedAt: updateResult.archivedAt
      }
    });

  } catch (err) {
    console.error('❌ Error archiving event:', err);
    console.error('❌ Error details:', {
      message: err.message,
      stack: err.stack,
      eventType: req.params?.eventType,
      eventId: req.params?.eventId
    });
    res.status(500).json({
      success: false,
      message: 'Server error during archiving',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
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

    // Find the event to check if it exists and is archived
    const existingEvent = await EventModel.findById(eventId);
    if (!existingEvent) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (!existingEvent.archived) {
      return res.status(400).json({
        success: false,
        message: 'Event is not archived'
      });
    }

    // Unarchive the event
    // Use findByIdAndUpdate to avoid validation errors with invalid createdBy values
    const updateResult = await EventModel.findByIdAndUpdate(
      eventId,
      {
        $set: {
          archived: false,
          archivedAt: null,
          updatedAt: new Date()
        }
      },
      {
        new: true, // Return updated document
        runValidators: false // Skip validation to avoid errors with invalid createdBy values
      }
    );
    
    if (!updateResult) {
      return res.status(500).json({
        success: false,
        message: 'Failed to unarchive event'
      });
    }

    console.log(`✅ Event unarchived: ${eventType} ${eventId} (${updateResult.name || updateResult.type || 'Event'})`);

    res.status(200).json({
      success: true,
      message: 'Event unarchived successfully',
      event: {
        id: updateResult._id,
        name: updateResult.name || updateResult.type || 'Event',
        archived: updateResult.archived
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

