const GymSession = require('../models/GymSession');
const User = require('../models/User');
const EventRegistration = require('../models/EventRegistration');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');
const { sendGymSessionUpdateEmail } = require('../utils/emailService');
const mongoose = require('mongoose');
// Note: Gym sessions don't have registrations yet, but we'll check for future registrations

// Create a new gym session
const createGymSession = async (req, res) => {
  try {
    const { date, time, duration, type, maxParticipants } = req.body;

    // Validate required fields
    if (!date || !time || !duration || !type || !maxParticipants) {
      return res.status(400).json({ 
        message: 'All fields are required: date, time, duration, type, maxParticipants' 
      });
    }

    // Validate type
    const validTypes = ['yoga', 'pilates', 'aerobics', 'zumba', 'crossCircuit', 'kickBoxing'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        message: `Type must be one of: ${validTypes.join(', ')}` 
      });
    }

    // Validate duration
    if (duration < 1) {
      return res.status(400).json({ 
        message: 'Duration must be at least 1 minute' 
      });
    }

    // Validate maxParticipants
    if (maxParticipants < 1) {
      return res.status(400).json({ 
        message: 'Max participants must be at least 1' 
      });
    }

    // Validate time format (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(time)) {
      return res.status(400).json({ 
        message: 'Time must be in HH:MM format (24-hour format)' 
      });
    }

    // Validate date
    const sessionDate = new Date(date);
    if (isNaN(sessionDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Check if date and time combination is in the past
    const now = new Date();
    const sessionDateTime = new Date(date);
    const [hours, minutes] = time.split(':');
    if (hours && minutes) {
      sessionDateTime.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
    }
    
    if (sessionDateTime < now) {
      return res.status(400).json({ 
        message: 'Gym session date and time cannot be in the past' 
      });
    }

    // Get the event office user who created this session
    let createdBy = null;
    if (req.user && req.user._id) {
      createdBy = req.user._id;
    } else if (req.user && req.user.email) {
      const eventOfficeUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['event_office', 'admin'] } 
      });
      if (eventOfficeUser) {
        createdBy = eventOfficeUser._id;
      }
    }

    if (!createdBy) {
      return res.status(401).json({ 
        message: 'Unable to identify event office user' 
      });
    }

    // Determine status based on date and time
    let status = 'upcoming';
    const endDateTime = new Date(sessionDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + duration);
    
    if (sessionDateTime <= now && endDateTime >= now) {
      status = 'ongoing';
    } else if (endDateTime < now) {
      status = 'completed';
    }

    // Create new gym session
    // Store just the date part (time is stored separately)
    const sessionDateOnly = new Date(sessionDateTime);
    sessionDateOnly.setHours(0, 0, 0, 0);
    
    const gymSession = new GymSession({
      date: sessionDateOnly,
      time: time.trim(),
      duration: parseInt(duration, 10),
      type: type,
      maxParticipants: parseInt(maxParticipants, 10),
      createdBy: createdBy,
      status: status
    });

    await gymSession.save();

    // Send notifications to eligible users about the new event
    try {
      const sessionName = `${type.charAt(0).toUpperCase() + type.slice(1)} Session`;
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor', 'event_office'],
        'new_event',
        'New Event: Gym Session',
        `A new gym session "${sessionName}" has been added. Check it out!`,
        'gymSession',
        gymSession._id
      );
    } catch (notifErr) {
      console.error('Error sending new event notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Gym session created: ${type} on ${date} at ${time} by ${req.user.email}`);

    res.status(201).json({
      message: 'Gym session created successfully',
      gymSession: {
        id: gymSession._id,
        date: gymSession.date,
        time: gymSession.time,
        duration: gymSession.duration,
        type: gymSession.type,
        maxParticipants: gymSession.maxParticipants,
        registeredCount: gymSession.registeredCount,
        status: gymSession.status,
        createdAt: gymSession.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating gym session:', err);
    res.status(500).json({ message: 'Server error during gym session creation' });
  }
};

// Get all gym sessions
const getAllGymSessions = async (req, res) => {
  try {
    const gymSessions = await GymSession.find({})
      .populate('createdBy', 'firstName lastName email')
      .sort({ date: 1, time: 1 })
      .lean();

    const formattedSessions = gymSessions.map(session => {
      let createdByInfo = { email: 'Unknown', firstName: '', lastName: '' };
      if (session.createdBy) {
        if (typeof session.createdBy === 'object' && session.createdBy.email) {
          createdByInfo = {
            email: session.createdBy.email,
            firstName: session.createdBy.firstName || '',
            lastName: session.createdBy.lastName || ''
          };
        } else if (typeof session.createdBy === 'string') {
          createdByInfo.email = session.createdBy;
        }
      }

      return {
        id: session._id,
        date: session.date,
        time: session.time,
        duration: session.duration,
        type: session.type,
        maxParticipants: session.maxParticipants,
        registeredCount: session.registeredCount || 0,
        status: session.status,
        createdBy: createdByInfo,
        createdAt: session.createdAt
      };
    });

    res.status(200).json({
      success: true,
      gymSessions: formattedSessions,
      total: formattedSessions.length
    });

  } catch (err) {
    console.error('Error fetching gym sessions:', err);
    res.status(500).json({ message: 'Server error fetching gym sessions' });
  }
};

// Get gym schedule grouped by month (accessible to Student, Staff, Events Office, TA, Professor)
const getGymSchedule = async (req, res) => {
  try {
    // Get all gym sessions (excluding cancelled)
    const gymSessions = await GymSession.find({
      status: { $ne: 'cancelled' }
    })
      .sort({ date: 1, time: 1 })
      .lean();

    // Group sessions by month
    const scheduleByMonth = {};
    
    gymSessions.forEach(session => {
      if (!session.date) return; // Skip sessions without date
      
      const date = new Date(session.date);
      if (isNaN(date.getTime())) return; // Skip invalid dates
      
      // Get month key (YYYY-MM format)
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const monthKey = `${year}-${month}`;
      
      // Format session type name
      const sessionTypeName = session.type 
        ? session.type.charAt(0).toUpperCase() + session.type.slice(1).replace(/([A-Z])/g, ' $1').trim()
        : 'Unknown';
      
      // Combine date and time for startDateTime
      let startDateTime = new Date(date);
      if (session.time && typeof session.time === 'string') {
        const timeParts = session.time.split(':');
        if (timeParts.length >= 2) {
          const hours = parseInt(timeParts[0], 10) || 0;
          const minutes = parseInt(timeParts[1], 10) || 0;
          startDateTime.setHours(hours, minutes, 0, 0);
        }
      }
      
      // Calculate endDateTime
      const endDateTime = new Date(startDateTime);
      endDateTime.setMinutes(endDateTime.getMinutes() + (session.duration || 0));
      
      if (!scheduleByMonth[monthKey]) {
        scheduleByMonth[monthKey] = {
          year: year,
          month: parseInt(month, 10),
          monthName: date.toLocaleString('en-US', { month: 'long' }),
          sessions: []
        };
      }
      
      scheduleByMonth[monthKey].sessions.push({
        id: session._id.toString(),
        date: date.toISOString().split('T')[0], // YYYY-MM-DD format
        time: session.time || '',
        duration: session.duration || 0,
        type: session.type || '',
        typeName: sessionTypeName,
        maxParticipants: session.maxParticipants || 0,
        registeredCount: session.registeredCount || 0,
        status: session.status || 'upcoming',
        startDateTime: startDateTime.toISOString(),
        endDateTime: endDateTime.toISOString(),
        dayOfWeek: date.toLocaleString('en-US', { weekday: 'long' }),
        dayOfMonth: date.getDate()
      });
    });
    
    // Convert to array and sort by month
    const scheduleArray = Object.values(scheduleByMonth).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });

    res.status(200).json({
      success: true,
      schedule: scheduleArray,
      totalSessions: gymSessions.length
    });

  } catch (err) {
    console.error('Error fetching gym schedule:', err);
    res.status(500).json({ message: 'Server error fetching gym schedule' });
  }
};

// Delete a gym session (Event Office/Admin only, if no registrations)
const deleteGymSession = async (req, res) => {
  try {
    const { gymSessionId } = req.params;

    if (!gymSessionId) {
      return res.status(400).json({ message: 'Gym session ID is required' });
    }

    // Get the gym session
    const gymSession = await GymSession.findById(gymSessionId);
    if (!gymSession) {
      return res.status(404).json({ message: 'Gym session not found' });
    }

    // Ensure no users are registered before deleting
    const registrationCount = await EventRegistration.countDocuments({
      eventType: 'gymSession',
      eventId: gymSessionId
    });
    if (registrationCount > 0) {
      return res.status(400).json({
        message: `Cannot delete gym session. There are ${registrationCount} registration(s) for this session.`
      });
    }

    // Delete the gym session
    await GymSession.findByIdAndDelete(gymSessionId);

    console.log(`🗑️ Gym session deleted: ${gymSession.type} on ${gymSession.date} by ${req.user.email}.`);

    res.status(200).json({
      success: true,
      message: 'Gym session deleted successfully',
      deletedGymSession: {
        id: gymSession._id,
        type: gymSession.type,
        date: gymSession.date
      }
    });

  } catch (err) {
    console.error('Error deleting gym session:', err);
    res.status(500).json({ message: 'Server error during gym session deletion' });
  }
};

// Update/edit a gym session (Event Office/Admin only, only date, time, and duration can be edited)
const updateGymSession = async (req, res) => {
  try {
    const { gymSessionId } = req.params;
    const { date, time, duration } = req.body;

    // Validate gym session ID
    if (!gymSessionId || !require('mongoose').Types.ObjectId.isValid(gymSessionId)) {
      return res.status(400).json({ message: 'Invalid gym session ID format' });
    }

    // Find the gym session
    const gymSession = await GymSession.findById(gymSessionId);
    if (!gymSession) {
      return res.status(404).json({ message: 'Gym session not found' });
    }

    // Check if gym session has started (cannot edit if it has started)
    const now = new Date();
    const sessionDateTime = new Date(gymSession.date);
    const [hours, minutes] = gymSession.time.split(':');
    if (hours && minutes) {
      sessionDateTime.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
    }
    
    if (sessionDateTime <= now) {
      return res.status(400).json({ 
        message: 'Cannot edit gym session. The session has already started or is in the past.' 
      });
    }

    // Validate required fields (only date, time, and duration are allowed)
    if (!date || !time || !duration) {
      return res.status(400).json({ 
        message: 'All fields are required: date, time, duration' 
      });
    }

    // Validate time format (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(time)) {
      return res.status(400).json({ 
        message: 'Time must be in HH:MM format (24-hour format)' 
      });
    }

    // Validate duration
    const durationNum = parseInt(duration, 10);
    if (isNaN(durationNum) || durationNum < 1) {
      return res.status(400).json({ 
        message: 'Duration must be at least 1 minute' 
      });
    }

    // Validate date
    const sessionDate = new Date(date);
    if (isNaN(sessionDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Check if new date and time combination is in the past
    const newSessionDateTime = new Date(date);
    const [newHours, newMinutes] = time.split(':');
    if (newHours && newMinutes) {
      newSessionDateTime.setHours(parseInt(newHours, 10), parseInt(newMinutes, 10), 0, 0);
    }
    
    if (newSessionDateTime < now) {
      return res.status(400).json({ 
        message: 'Gym session date and time cannot be in the past' 
      });
    }

    // Update only the allowed fields: date, time, and duration
    // Store just the date part (time is stored separately)
    const sessionDateOnly = new Date(newSessionDateTime);
    sessionDateOnly.setHours(0, 0, 0, 0);
    
    gymSession.date = sessionDateOnly;
    gymSession.time = time.trim();
    gymSession.duration = durationNum;

    // Update status based on new date and time
    let status = 'upcoming';
    const endDateTime = new Date(newSessionDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + durationNum);
    
    if (newSessionDateTime <= now && endDateTime >= now) {
      status = 'ongoing';
    } else if (endDateTime < now) {
      status = 'completed';
    }
    gymSession.status = status;

    // Store old values for email notification
    const oldDate = gymSession.date;
    const oldTime = gymSession.time;

    // Update updatedAt timestamp
    gymSession.updatedAt = Date.now();

    await gymSession.save();

    // Get all registrations for this gym session and send update emails
    const registrations = await EventRegistration.find({
      eventType: 'gymSession',
      eventId: gymSessionId,
      status: { $in: ['registered'] } // Only active registrations
    }).populate('registeredBy', 'firstName lastName email');

    if (registrations.length > 0) {
      const sessionName = `${gymSession.type.charAt(0).toUpperCase() + gymSession.type.slice(1)} Session`;
      const newDate = gymSession.date;
      const newTime = gymSession.time;

      for (const registration of registrations) {
        if (registration.registeredBy && registration.registeredBy.email) {
          const userName = registration.registeredBy.firstName 
            ? `${registration.registeredBy.firstName} ${registration.registeredBy.lastName || ''}`.trim()
            : registration.registrantName || 'User';
          
          try {
            await sendGymSessionUpdateEmail(
              registration.registeredBy.email,
              userName,
              sessionName,
              'edited',
              oldDate,
              newDate,
              oldTime,
              newTime
            );
          } catch (emailErr) {
            console.error(`Error sending update email to ${registration.registeredBy.email}:`, emailErr);
            // Continue with other emails even if one fails
          }
        }
      }
    }

    console.log(`✅ Gym session updated: ${gymSession.type} on ${date} at ${time} by ${req.user.email}. ${registrations.length} users notified.`);

    res.status(200).json({
      success: true,
      message: 'Gym session updated successfully',
      gymSession: {
        id: gymSession._id,
        date: gymSession.date,
        time: gymSession.time,
        duration: gymSession.duration,
        type: gymSession.type,
        maxParticipants: gymSession.maxParticipants,
        registeredCount: gymSession.registeredCount,
        status: gymSession.status,
        updatedAt: gymSession.updatedAt
      }
    });

  } catch (err) {
    console.error('Error updating gym session:', err);
    res.status(500).json({ message: 'Server error during gym session update', error: err.message });
  }
};

// Cancel a gym session (Events Office)
const cancelGymSession = async (req, res) => {
  try {
    const { gymSessionId } = req.params;

    // Validate gymSessionId
    if (!gymSessionId || !mongoose.Types.ObjectId.isValid(gymSessionId)) {
      return res.status(400).json({ 
        message: 'Invalid gym session ID format' 
      });
    }

    // Find the gym session
    const gymSession = await GymSession.findById(gymSessionId);
    if (!gymSession) {
      return res.status(404).json({ 
        message: 'Gym session not found' 
      });
    }

    // Check if already cancelled
    if (gymSession.status === 'cancelled') {
      return res.status(400).json({ 
        message: 'Gym session is already cancelled' 
      });
    }

    // Store old values for email notification
    const oldDate = gymSession.date;
    const oldTime = gymSession.time;
    const sessionName = `${gymSession.type.charAt(0).toUpperCase() + gymSession.type.slice(1)} Session`;

    // Cancel the gym session
    gymSession.status = 'cancelled';
    gymSession.cancelled = true;
    
    // Explicitly set updatedAt
    gymSession.updatedAt = new Date();
    
    // Ensure time is preserved (defensive programming)
    if (!gymSession.time || gymSession.time.trim() === '') {
      console.error(`⚠️ Warning: gym session ${gymSessionId} has missing time field before saving:`, gymSession.time);
      return res.status(400).json({
        message: 'Gym session has missing required fields (time). Cannot cancel.'
      });
    }

    await gymSession.save();

    // Get all registrations for this gym session and send cancellation emails
    const registrations = await EventRegistration.find({
      eventType: 'gymSession',
      eventId: gymSessionId,
      status: { $in: ['registered'] } // Only active registrations
    }).populate('registeredBy', 'firstName lastName email');

    if (registrations.length > 0) {
      for (const registration of registrations) {
        if (registration.registeredBy && registration.registeredBy.email) {
          const userName = `${registration.registeredBy.firstName} ${registration.registeredBy.lastName || ''}`.trim();
          try {
            await sendGymSessionUpdateEmail(
              registration.registeredBy.email,
              userName,
              sessionName,
              'cancelled',
              oldDate,
              null,
              oldTime,
              null
            );
          } catch (emailErr) {
            console.error(`Error sending cancellation email to ${registration.registeredBy.email}:`, emailErr);
            // Continue with other emails even if one fails
          }
        }
      }
    }

    console.log(`✅ Gym session cancelled: ${sessionName} by ${req.user.email}. ${registrations.length} users notified.`);

    res.status(200).json({
      success: true,
      message: 'Gym session cancelled successfully',
      gymSession: {
        id: gymSession._id,
        type: gymSession.type,
        date: gymSession.date,
        time: gymSession.time,
        status: gymSession.status,
        cancelledAt: gymSession.updatedAt
      }
    });

  } catch (err) {
    console.error('Error cancelling gym session:', err);
    res.status(500).json({ 
      message: 'Server error during gym session cancellation',
      error: err.message 
    });
  }
};
/// Register current user for a gym session (Student/Staff/TA/Professor)
const registerForGymSession = async (req, res) => {
  try {
    const { gymSessionId } = req.params;

    if (!gymSessionId || !mongoose.Types.ObjectId.isValid(gymSessionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid gym session ID format'
      });
    }

    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated'
      });
    }

    // Only Student, Staff, TA, Professor can register
    const allowedRoles = ['student', 'staff', 'ta', 'professor'];
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only students, staff, TAs, and professors can register for gym sessions.'
      });
    }

    const gymSession = await GymSession.findById(gymSessionId);
    if (!gymSession) {
      return res.status(404).json({
        success: false,
        message: 'Gym session not found'
      });
    }

    // Cannot register cancelled or completed sessions
    if (gymSession.status === 'cancelled' || gymSession.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: `You cannot register for a ${gymSession.status} session.`
      });
    }

    // Capacity check
    const currentCount = gymSession.registeredCount || 0;
    if (currentCount >= gymSession.maxParticipants) {
      return res.status(400).json({
        success: false,
        message: 'This session is already full.'
      });
    }

    // Check if user is already registered (EventRegistration is already used elsewhere)
    const existing = await EventRegistration.findOne({
      eventType: 'gymSession',
      eventId: gymSessionId,
      registeredBy: user._id,
      status: 'registered'
    });

    if (existing) {
      return res.status(200).json({
        success: false,
        message: 'You are already registered for this session.'
      });
    }

    // Create registration document
    const registrantName = user.firstName
      ? `${user.firstName} ${user.lastName || ''}`.trim()
      : (user.email || 'User');

 const registration = new EventRegistration({
  eventType: 'gymSession',
  eventId: gymSessionId,
  eventTypeModel: 'GymSession',   // REQUIRED

  registrantName,                 // REQUIRED
  registrantEmail: user.email,    // REQUIRED
  registrantId: user._id.toString(), // REQUIRED
  registrantRole: user.role,      // REQUIRED

  registeredBy: user._id,
  status: 'registered',
  paymentStatus: 'not_required'
});


    await registration.save();

    // Increment registeredCount on the session
    gymSession.registeredCount = currentCount + 1;
    await gymSession.save();

    return res.status(201).json({
      success: true,
      message: 'You are registered for this gym session.',
      session: {
        id: gymSession._id,
        date: gymSession.date,
        time: gymSession.time,
        duration: gymSession.duration,
        type: gymSession.type,
        maxParticipants: gymSession.maxParticipants,
        registeredCount: gymSession.registeredCount,
        status: gymSession.status
      }
    });
  } catch (err) {
    console.error('Error registering for gym session:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error during gym session registration'
    });
  }
};


module.exports = {
  createGymSession,
  getAllGymSessions,
  getGymSchedule,
  deleteGymSession,
  updateGymSession,
  cancelGymSession,
  registerForGymSession 
};

