const Waitlist = require('../models/Waitlist');
const EventRegistration = require('../models/EventRegistration');
const Workshop = require('../models/Workshop');
const Trip = require('../models/Trip');
const GymSession = require('../models/GymSession');
const User = require('../models/User');
const { sendNotificationToUser } = require('../utils/notificationHelper');
const mongoose = require('mongoose');

// Join waitlist for an event
const joinWaitlist = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    const { name, email, idNumber } = req.body;
    const userId = req.user._id;

    // Validate required fields
    if (!name || !email || !idNumber) {
      return res.status(400).json({ 
        success: false,
        message: 'All fields are required: name, email, idNumber' 
      });
    }

    // Validate event type
    if (!['workshop', 'trip', 'gymSession'].includes(eventType)) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid event type' 
      });
    }

    // Get the event
    let event;
    const eventModelMap = {
      workshop: Workshop,
      trip: Trip,
      gymSession: GymSession
    };
    const EventModel = eventModelMap[eventType];
    
    if (!EventModel) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid event type' 
      });
    }

    event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if event is archived or not available
    if (event.archived) {
      return res.status(400).json({ 
        success: false,
        message: 'This event has been archived and is no longer available' 
      });
    }

    // Check if user is already registered
    const existingRegistration = await EventRegistration.findOne({
      eventType,
      eventId,
      registeredBy: userId,
      status: { $in: ['registered', 'attended'] }
    });

    if (existingRegistration) {
      return res.status(400).json({ 
        success: false,
        message: 'You are already registered for this event' 
      });
    }

    // Check if user is already on waitlist (active entries only)
    const existingWaitlist = await Waitlist.findOne({
      eventType,
      eventId,
      userId,
      status: { $in: ['waiting', 'notified'] }
    });

    if (existingWaitlist) {
      return res.status(400).json({ 
        success: false,
        message: 'You are already on the waitlist for this event',
        waitlistPosition: existingWaitlist.position
      });
    }

    // Check for any existing entries (cancelled or promoted) and delete them to allow re-registration
    // This handles cases where entries weren't fully deleted or were marked as cancelled
    const anyExistingEntry = await Waitlist.findOne({
      eventType,
      eventId,
      userId
    });

    if (anyExistingEntry && (anyExistingEntry.status === 'cancelled' || anyExistingEntry.status === 'promoted')) {
      // Delete cancelled/promoted entry to allow re-registration
      await Waitlist.findByIdAndDelete(anyExistingEntry._id);
      console.log(`✅ Deleted ${anyExistingEntry.status} waitlist entry for user ${userId} to allow re-registration`);
    } else if (anyExistingEntry) {
      // If there's an active entry that wasn't caught by the first check, return error
      return res.status(400).json({ 
        success: false,
        message: 'You are already on the waitlist for this event',
        waitlistPosition: anyExistingEntry.position
      });
    }

    // Get user role
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false,
        message: 'User not found' 
      });
    }

    const userRole = user.role;
    if (!['student', 'staff', 'ta', 'professor'].includes(userRole)) {
      return res.status(403).json({ 
        success: false,
        message: 'Only students, staff, TA, and professors can join waitlists' 
      });
    }

    // Get current waitlist count to determine position
    const waitlistCount = await Waitlist.countDocuments({
      eventType,
      eventId,
      status: { $in: ['waiting', 'notified'] }
    });

    const position = waitlistCount + 1;

    // Create waitlist entry
    const waitlistEntry = new Waitlist({
      eventType,
      eventId,
      eventTypeModel: eventType === 'workshop' ? 'Workshop' : eventType === 'trip' ? 'Trip' : 'GymSession',
      userId,
      registrantName: name.trim(),
      registrantEmail: email.toLowerCase().trim(),
      registrantId: idNumber.trim(),
      registrantRole: userRole,
      position,
      status: 'waiting'
    });

    await waitlistEntry.save();

    console.log(`✅ Waitlist entry created: ${name} joined waitlist for ${eventType} ${eventId} at position ${position}`);

    res.status(201).json({
      success: true,
      message: 'Successfully joined the waitlist',
      waitlist: {
        id: waitlistEntry._id,
        position: waitlistEntry.position,
        eventType,
        eventId,
        eventName: event.name || event.type || 'Event'
      }
    });

  } catch (err) {
    console.error('Error joining waitlist:', err);
    if (err.code === 11000) {
      // Duplicate key error - unique constraint violation
      // This can happen if there's still a cancelled/promoted entry in the database
      try {
        const duplicateEntry = await Waitlist.findOne({
          eventType,
          eventId,
          userId
        });
        
        if (duplicateEntry) {
          if (duplicateEntry.status === 'cancelled' || duplicateEntry.status === 'promoted') {
            // Delete cancelled/promoted entry and retry
            await Waitlist.findByIdAndDelete(duplicateEntry._id);
            console.log(`✅ Deleted ${duplicateEntry.status} duplicate entry for user ${userId}, allowing re-registration`);
            // Return error asking user to retry
            return res.status(400).json({ 
              success: false,
              message: 'Previous waitlist entry found and removed. Please try again.' 
            });
          } else {
            // Active entry exists
            return res.status(400).json({ 
              success: false,
              message: 'You are already on the waitlist for this event',
              waitlistPosition: duplicateEntry.position
            });
          }
        }
      } catch (deleteErr) {
        console.error('Error handling duplicate entry:', deleteErr);
      }
      
      return res.status(400).json({ 
        success: false,
        message: 'You are already on the waitlist for this event. If you were recently removed, please wait a moment and try again.' 
      });
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error joining waitlist' 
    });
  }
};

// Leave waitlist
const leaveWaitlist = async (req, res) => {
  try {
    const { waitlistId } = req.params;
    const userId = req.user._id;

    const waitlistEntry = await Waitlist.findById(waitlistId);
    if (!waitlistEntry) {
      return res.status(404).json({ 
        success: false,
        message: 'Waitlist entry not found' 
      });
    }

    // Verify user owns this waitlist entry
    if (waitlistEntry.userId.toString() !== userId.toString()) {
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized' 
      });
    }

    // Update status to cancelled
    waitlistEntry.status = 'cancelled';
    await waitlistEntry.save();

    // Recalculate positions for remaining waitlist entries
    await recalculateWaitlistPositions(waitlistEntry.eventType, waitlistEntry.eventId);

    console.log(`✅ Waitlist entry cancelled: ${waitlistEntry.registrantName} left waitlist`);

    res.status(200).json({
      success: true,
      message: 'Successfully left the waitlist'
    });

  } catch (err) {
    console.error('Error leaving waitlist:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error leaving waitlist' 
    });
  }
};

// Get user's waitlist entries
const getMyWaitlist = async (req, res) => {
  try {
    const userId = req.user._id;

    const waitlistEntries = await Waitlist.find({
      userId,
      status: { $in: ['waiting', 'notified'] }
    })
      .populate('eventId', 'name type date time capacity maxParticipants')
      .sort({ joinedAt: 1 });

    res.status(200).json({
      success: true,
      waitlist: waitlistEntries.map(entry => ({
        id: entry._id,
        eventType: entry.eventType,
        eventId: entry.eventId,
        eventName: entry.eventId?.name || entry.eventId?.type || 'Event',
        position: entry.position,
        status: entry.status,
        joinedAt: entry.joinedAt,
        notifiedAt: entry.notifiedAt
      }))
    });

  } catch (err) {
    console.error('Error getting waitlist:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error getting waitlist' 
    });
  }
};

// Get waitlist for an event (admin/event office)
const getEventWaitlist = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    const waitlistEntries = await Waitlist.find({
      eventType,
      eventId,
      status: { $in: ['waiting', 'notified'] }
    })
      .populate('userId', 'firstName lastName email role')
      .sort({ position: 1 });

    const waitlistData = waitlistEntries.map(entry => ({
      id: entry._id,
      userId: entry.userId._id,
      userName: `${entry.userId.firstName} ${entry.userId.lastName}`,
      userEmail: entry.userId.email,
      userRole: entry.userId.role,
      registrantName: entry.registrantName,
      registrantEmail: entry.registrantEmail,
      registrantId: entry.registrantId,
      position: entry.position,
      status: entry.status,
      joinedAt: entry.joinedAt,
      notifiedAt: entry.notifiedAt
    }));

    console.log(`✅ Retrieved ${waitlistData.length} waitlist entries for ${eventType} ${eventId}`);

    res.status(200).json({
      success: true,
      waitlist: waitlistData,
      total: waitlistData.length
    });

  } catch (err) {
    console.error('Error getting event waitlist:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error getting event waitlist' 
    });
  }
};

// Promote waitlist member to registration (admin/event office)
const promoteWaitlistMember = async (req, res) => {
  try {
    const { waitlistId } = req.params;

    const waitlistEntry = await Waitlist.findById(waitlistId)
      .populate('userId')
      .populate('eventId');

    if (!waitlistEntry) {
      return res.status(404).json({ 
        success: false,
        message: 'Waitlist entry not found' 
      });
    }

    if (waitlistEntry.status === 'promoted') {
      return res.status(400).json({ 
        success: false,
        message: 'This waitlist member has already been promoted' 
      });
    }

    // Check if event still has capacity
    const eventType = waitlistEntry.eventType;
    const eventId = waitlistEntry.eventId._id;

    const currentRegistrations = await EventRegistration.countDocuments({
      eventType,
      eventId,
      status: { $in: ['registered', 'attended'] }
    });

    let capacity;
    if (eventType === 'workshop') {
      capacity = waitlistEntry.eventId.capacity;
    } else if (eventType === 'trip') {
      capacity = waitlistEntry.eventId.capacity;
    } else if (eventType === 'gymSession') {
      capacity = waitlistEntry.eventId.maxParticipants;
    }

    if (currentRegistrations >= capacity) {
      return res.status(400).json({ 
        success: false,
        message: 'Event is at full capacity. Cannot promote waitlist member.' 
      });
    }

    // Create registration
    const registration = new EventRegistration({
      eventType,
      eventId,
      eventTypeModel: waitlistEntry.eventTypeModel,
      registrantName: waitlistEntry.registrantName,
      registrantEmail: waitlistEntry.registrantEmail,
      registrantId: waitlistEntry.registrantId,
      registrantRole: waitlistEntry.registrantRole,
      registeredBy: waitlistEntry.userId._id,
      status: 'registered'
    });

    await registration.save();

    // Update waitlist entry
    waitlistEntry.status = 'promoted';
    waitlistEntry.promotedAt = new Date();
    await waitlistEntry.save();

    // Send notification
    const eventName = waitlistEntry.eventId.name || waitlistEntry.eventId.type || 'Event';
    await sendNotificationToUser(
      waitlistEntry.userId._id,
      'waitlist_promoted',
      `Spot Available: ${eventName}`,
      `Great news! A spot has opened up for "${eventName}". You have been automatically registered.`,
      eventType,
      eventId
    );

    // Recalculate positions for remaining waitlist members and notify them of position changes
    await recalculateWaitlistPositions(eventType, eventId, true);

    console.log(`✅ Waitlist member promoted: ${waitlistEntry.registrantName} registered for ${eventName}`);

    res.status(200).json({
      success: true,
      message: 'Waitlist member successfully promoted to registration',
      registration: {
        id: registration._id,
        registrantName: registration.registrantName,
        registrantEmail: registration.registrantEmail
      }
    });

  } catch (err) {
    console.error('Error promoting waitlist member:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error promoting waitlist member' 
    });
  }
};

// Remove waitlist member (admin/event office)
const removeWaitlistMember = async (req, res) => {
  try {
    const { waitlistId } = req.params;

    const waitlistEntry = await Waitlist.findById(waitlistId);
    if (!waitlistEntry) {
      return res.status(404).json({ 
        success: false,
        message: 'Waitlist entry not found' 
      });
    }

    const eventType = waitlistEntry.eventType;
    const eventId = waitlistEntry.eventId;
    const userId = waitlistEntry.userId;

    // Get event name before deleting
    let eventName = 'Event';
    const eventModelMap = {
      workshop: Workshop,
      trip: Trip,
      gymSession: GymSession
    };
    const EventModel = eventModelMap[eventType];
    if (EventModel) {
      const event = await EventModel.findById(eventId);
      eventName = event?.name || event?.type || 'Event';
    }

    // Send notification to user before deleting
    await sendNotificationToUser(
      userId,
      'waitlist_removed',
      `Removed from Waitlist: ${eventName}`,
      `You have been removed from the waitlist for "${eventName}". You can re-register for the waitlist if you wish.`,
      eventType,
      eventId
    );

    // Delete the entry completely so user can re-register
    await Waitlist.findByIdAndDelete(waitlistId);

    // Recalculate positions for remaining entries and notify changes
    await recalculateWaitlistPositions(eventType, eventId, true);

    console.log(`✅ Waitlist member removed by admin - entry deleted, notification sent to user ${userId}`);

    res.status(200).json({
      success: true,
      message: 'Waitlist member successfully removed. They have been notified and can re-register for the waitlist.'
    });

  } catch (err) {
    console.error('Error removing waitlist member:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error removing waitlist member' 
    });
  }
};

// Reorder waitlist positions (admin/event office)
const reorderWaitlist = async (req, res) => {
  try {
    const { waitlistId1, waitlistId2 } = req.body;

    if (!waitlistId1 || !waitlistId2) {
      return res.status(400).json({ 
        success: false,
        message: 'Both waitlist IDs are required' 
      });
    }

    const entry1 = await Waitlist.findById(waitlistId1);
    const entry2 = await Waitlist.findById(waitlistId2);

    if (!entry1 || !entry2) {
      return res.status(404).json({ 
        success: false,
        message: 'One or both waitlist entries not found' 
      });
    }

    // Verify they're for the same event
    if (entry1.eventType !== entry2.eventType || 
        entry1.eventId.toString() !== entry2.eventId.toString()) {
      return res.status(400).json({ 
        success: false,
        message: 'Cannot reorder entries from different events' 
      });
    }

    const eventType = entry1.eventType;
    const eventId = entry1.eventId;
    
    // Get event name
    let eventName = 'Event';
    const eventModelMap = {
      workshop: Workshop,
      trip: Trip,
      gymSession: GymSession
    };
    const EventModel = eventModelMap[eventType];
    if (EventModel) {
      const event = await EventModel.findById(eventId);
      eventName = event?.name || event?.type || 'Event';
    }
    
    // Store old positions for notifications
    const oldPosition1 = entry1.position;
    const oldPosition2 = entry2.position;

    // Swap positions
    const tempPosition = entry1.position;
    entry1.position = entry2.position;
    entry2.position = tempPosition;

    await entry1.save();
    await entry2.save();

    // Get all waitlist entries to calculate people ahead
    const allEntries = await Waitlist.find({
      eventType,
      eventId,
      status: { $in: ['waiting', 'notified'] }
    }).sort({ position: 1 });

    // Notify both users about position change
    const peopleAhead1 = entry1.position - 1;
    const peopleAhead2 = entry2.position - 1;

    await sendNotificationToUser(
      entry1.userId,
      'waitlist_position_changed',
      `Waitlist Position Updated: ${eventName}`,
      `Your waitlist position for "${eventName}" has changed from #${oldPosition1} to #${entry1.position}. ${peopleAhead1 === 0 ? 'You are next in line!' : `There ${peopleAhead1 === 1 ? 'is' : 'are'} ${peopleAhead1} ${peopleAhead1 === 1 ? 'person' : 'people'} ahead of you.`}`,
      eventType,
      eventId
    );

    await sendNotificationToUser(
      entry2.userId,
      'waitlist_position_changed',
      `Waitlist Position Updated: ${eventName}`,
      `Your waitlist position for "${eventName}" has changed from #${oldPosition2} to #${entry2.position}. ${peopleAhead2 === 0 ? 'You are next in line!' : `There ${peopleAhead2 === 1 ? 'is' : 'are'} ${peopleAhead2} ${peopleAhead2 === 1 ? 'person' : 'people'} ahead of you.`}`,
      eventType,
      eventId
    );

    // Note: We don't need to notify other users when swapping - only the two swapped users are affected

    console.log(`✅ Waitlist positions swapped: ${entry1.registrantName} (#${oldPosition1} -> #${entry1.position}) <-> ${entry2.registrantName} (#${oldPosition2} -> #${entry2.position})`);

    res.status(200).json({
      success: true,
      message: 'Waitlist positions successfully swapped. Affected users have been notified.',
      waitlist: [
        {
          id: entry1._id,
          position: entry1.position,
          name: entry1.registrantName
        },
        {
          id: entry2._id,
          position: entry2.position,
          name: entry2.registrantName
        }
      ]
    });

  } catch (err) {
    console.error('Error reordering waitlist:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error reordering waitlist' 
    });
  }
};

// Helper function to notify users about position changes
const notifyPositionChanges = async (eventType, eventId, eventName, allEntries, excludeIds = []) => {
  try {
    // Get event name if not provided
    if (!eventName) {
      const eventModelMap = {
        workshop: Workshop,
        trip: Trip,
        gymSession: GymSession
      };
      const EventModel = eventModelMap[eventType];
      if (EventModel) {
        const event = await EventModel.findById(eventId);
        eventName = event?.name || event?.type || 'Event';
      } else {
        eventName = 'Event';
      }
    }

    // Notify users whose positions changed (excluding already notified ones)
    for (const entry of allEntries) {
      if (excludeIds.includes(entry._id.toString())) {
        continue; // Skip already notified entries
      }

      const peopleAhead = entry.position - 1;
      await sendNotificationToUser(
        entry.userId,
        'waitlist_position_changed',
        `Waitlist Position Updated: ${eventName}`,
        `Your waitlist position for "${eventName}" is now #${entry.position}. ${peopleAhead === 0 ? 'You are next in line!' : `There ${peopleAhead === 1 ? 'is' : 'are'} ${peopleAhead} ${peopleAhead === 1 ? 'person' : 'people'} ahead of you.`}`,
        eventType,
        eventId
      );
    }
  } catch (err) {
    console.error('Error notifying position changes:', err);
    // Don't throw - this is a helper function
  }
};

// Helper function to recalculate waitlist positions
const recalculateWaitlistPositions = async (eventType, eventId, notifyChanges = false) => {
  // Get entries with their old positions
  const oldEntries = await Waitlist.find({
    eventType,
    eventId,
    status: { $in: ['waiting', 'notified'] }
  }).sort({ position: 1, joinedAt: 1 });

  // Create a map of old positions
  const oldPositions = new Map();
  oldEntries.forEach(entry => {
    oldPositions.set(entry._id.toString(), entry.position);
  });

  // Recalculate positions
  const waitlistEntries = await Waitlist.find({
    eventType,
    eventId,
    status: { $in: ['waiting', 'notified'] }
  }).sort({ position: 1, joinedAt: 1 });

  const changedEntries = [];
  for (let i = 0; i < waitlistEntries.length; i++) {
    const oldPosition = oldPositions.get(waitlistEntries[i]._id.toString());
    const newPosition = i + 1;
    
    if (oldPosition !== newPosition) {
      changedEntries.push({
        entry: waitlistEntries[i],
        oldPosition,
        newPosition
      });
    }
    
    waitlistEntries[i].position = newPosition;
    await waitlistEntries[i].save();
  }

  // Notify users whose positions changed
  if (notifyChanges && changedEntries.length > 0) {
    try {
      const eventModelMap = {
        workshop: Workshop,
        trip: Trip,
        gymSession: GymSession
      };
      const EventModel = eventModelMap[eventType];
      let eventName = 'Event';
      if (EventModel) {
        const event = await EventModel.findById(eventId);
        eventName = event?.name || event?.type || 'Event';
      }

      for (const { entry, oldPosition, newPosition } of changedEntries) {
        const peopleAhead = newPosition - 1;
        await sendNotificationToUser(
          entry.userId,
          'waitlist_position_changed',
          `Waitlist Position Updated: ${eventName}`,
          `Your waitlist position for "${eventName}" has changed from #${oldPosition} to #${newPosition}. ${peopleAhead === 0 ? 'You are next in line!' : `There ${peopleAhead === 1 ? 'is' : 'are'} ${peopleAhead} ${peopleAhead === 1 ? 'person' : 'people'} ahead of you.`}`,
          eventType,
          eventId
        );
      }
    } catch (err) {
      console.error('Error notifying position changes during recalculation:', err);
    }
  }
};

// Helper function to promote next waitlist member (called from registration cancellation or capacity increase)
const promoteNextWaitlistMember = async (eventType, eventId) => {
  try {
    // Get the next waiting member (not notified yet)
    const nextMember = await Waitlist.findOne({
      eventType,
      eventId,
      status: 'waiting'
    })
      .populate('userId')
      .populate('eventId')
      .sort({ position: 1 });

    if (!nextMember) {
      return null;
    }

    // Check if event still has capacity
    const currentRegistrations = await EventRegistration.countDocuments({
      eventType,
      eventId,
      status: { $in: ['registered', 'attended'] }
    });

    // Get fresh event data to ensure we have the latest capacity
    let capacity;
    let eventModel;
    if (eventType === 'workshop') {
      const Workshop = require('../models/Workshop');
      eventModel = await Workshop.findById(eventId);
      capacity = eventModel ? eventModel.capacity : nextMember.eventId.capacity;
    } else if (eventType === 'trip') {
      const Trip = require('../models/Trip');
      eventModel = await Trip.findById(eventId);
      capacity = eventModel ? eventModel.capacity : nextMember.eventId.capacity;
    } else if (eventType === 'gymSession') {
      const GymSession = require('../models/GymSession');
      eventModel = await GymSession.findById(eventId);
      capacity = eventModel ? eventModel.maxParticipants : nextMember.eventId.maxParticipants;
    } else {
      capacity = nextMember.eventId.capacity || nextMember.eventId.maxParticipants;
    }

    if (currentRegistrations >= capacity) {
      return null; // Still at capacity
    }

    // Create registration
    const registration = new EventRegistration({
      eventType,
      eventId,
      eventTypeModel: nextMember.eventTypeModel,
      registrantName: nextMember.registrantName,
      registrantEmail: nextMember.registrantEmail,
      registrantId: nextMember.registrantId,
      registrantRole: nextMember.registrantRole,
      registeredBy: nextMember.userId._id,
      status: 'registered'
    });

    await registration.save();

    // Update event's registeredCount if eventModel is available
    if (eventModel) {
      if (eventType === 'workshop' || eventType === 'trip') {
        eventModel.registeredCount = (eventModel.registeredCount || 0) + 1;
        await eventModel.save();
      } else if (eventType === 'gymSession') {
        eventModel.registeredCount = (eventModel.registeredCount || 0) + 1;
        await eventModel.save();
      }
    }

    // Store old position before updating
    const oldPosition = nextMember.position;

    // Update waitlist entry
    nextMember.status = 'promoted';
    nextMember.promotedAt = new Date();
    await nextMember.save();

    // Send notification - use fresh event data if available, otherwise use populated data
    const eventName = eventModel ? (eventModel.name || eventModel.type || 'Event') : (nextMember.eventId.name || nextMember.eventId.type || 'Event');
    await sendNotificationToUser(
      nextMember.userId._id,
      'waitlist_promoted',
      `Spot Available: ${eventName}`,
      `Great news! A spot has opened up for "${eventName}". You have been automatically registered.`,
      eventType,
      eventId
    );

    // Recalculate positions for remaining waitlist members and notify them of position changes
    await recalculateWaitlistPositions(eventType, eventId, true);

    console.log(`✅ Auto-promoted waitlist member: ${nextMember.registrantName} registered for ${eventName}`);

    return registration;
  } catch (err) {
    console.error('Error promoting next waitlist member:', err);
    return null;
  }
};

module.exports = {
  joinWaitlist,
  leaveWaitlist,
  getMyWaitlist,
  getEventWaitlist,
  promoteWaitlistMember,
  removeWaitlistMember,
  reorderWaitlist,
  promoteNextWaitlistMember
};

