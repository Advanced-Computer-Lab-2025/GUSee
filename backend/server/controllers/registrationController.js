const EventRegistration = require('../models/EventRegistration');
const Workshop = require('../models/Workshop');
const Trip = require('../models/Trip');
const GymSession = require('../models/GymSession');
const SpecialEvent = require('../models/SpecialEvent');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { sendCancellationConfirmationEmail } = require('../utils/emailService');
const { promoteNextWaitlistMember } = require('./waitlistController');
const mongoose = require('mongoose');

// Helper: compute start and end Date for different event types
const computeEventRange = (eventType, event) => {
  if (!event) return null;
  try {
    if (eventType === 'workshop' || eventType === 'trip') {
      const start = event.startDate ? new Date(event.startDate) : null;
      const end = event.endDate ? new Date(event.endDate) : null;
      if (start && end && !isNaN(start.getTime()) && !isNaN(end.getTime())) {
        return { start, end };
      }
      return null;
    }

    if (eventType === 'gymSession') {
      // gymSession stores date + time + duration (minutes)
      const date = event.date ? new Date(event.date) : null;
      if (!date || isNaN(date.getTime())) return null;
      let hours = 0, minutes = 0;
      if (event.time && typeof event.time === 'string') {
        const parts = event.time.split(':').map(p => parseInt(p, 10));
        if (parts.length >= 2) {
          hours = isNaN(parts[0]) ? 0 : parts[0];
          minutes = isNaN(parts[1]) ? 0 : parts[1];
        }
      }
      const start = new Date(date);
      start.setHours(hours, minutes, 0, 0);
      const duration = Number(event.duration) || 0; // minutes
      const end = new Date(start.getTime() + duration * 60000);
      return { start, end };
    }

    if (eventType === 'specialEvent') {
      // specialEvent stores date and time separately
      const date = event.date ? new Date(event.date) : null;
      if (!date || isNaN(date.getTime())) return null;
      let hours = 0, minutes = 0;
      if (event.time && typeof event.time === 'string') {
        const parts = event.time.split(':').map(p => parseInt(p, 10));
        if (parts.length >= 2) {
          hours = isNaN(parts[0]) ? 0 : parts[0];
          minutes = isNaN(parts[1]) ? 0 : parts[1];
        }
      }
      const start = new Date(date);
      start.setHours(hours, minutes, 0, 0);
      // Assume 2 hours duration for special events (can be adjusted)
      const end = new Date(start.getTime() + 2 * 60 * 60000);
      return { start, end };
    }
  } catch (e) {
    return null;
  }
  return null;
};
// Register for a workshop
const registerForWorkshop = async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { name, email, idNumber } = req.body;

    if (!name || !email || !idNumber) {
      return res.status(400).json({ message: 'All fields are required: name, email, idNumber' });
    }

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) return res.status(404).json({ message: 'Workshop not found' });

    if (workshop.archived) return res.status(400).json({ message: 'This workshop has been archived and is no longer available for registration' });
    if (workshop.status === 'pending' || workshop.status === 'rejected') return res.status(400).json({ message: 'This workshop is not available for registration yet' });

    const now = new Date();
    if (workshop.registrationDeadline < now) return res.status(400).json({ message: 'Registration deadline has passed for this workshop' });

    const currentRegistrations = await EventRegistration.countDocuments({ eventType: 'workshop', eventId: workshopId, status: { $in: ['registered', 'attended'] } });
    if (currentRegistrations >= workshop.capacity) {
      return res.status(400).json({ success: false, message: 'Workshop is at full capacity', waitlistAvailable: true });
    }

    // determine user role
    let userRole = 'student';
    if (req.user && req.user.role) userRole = req.user.role;
    else if (req.user && req.user.email) {
      const u = await User.findOne({ email: req.user.email });
      if (u) userRole = u.role;
    }
    if (!['student','staff','ta','professor'].includes(userRole)) return res.status(403).json({ message: 'Only students, staff, TA, and professors can register for workshops' });

    if (workshop.allowedRoles && workshop.allowedRoles.length > 0 && !workshop.allowedRoles.includes(userRole)) {
      return res.status(403).json({ message: `This workshop is restricted to: ${workshop.allowedRoles.join(', ')}. Your role (${userRole}) is not allowed.` });
    }

    const existingRegistration = await EventRegistration.findOne({ eventType: 'workshop', eventId: workshopId, $or: [ { registrantEmail: email.toLowerCase() }, { registrantId: idNumber } ] });
    if (existingRegistration) return res.status(400).json({ message: 'You are already registered for this workshop' });

    // identify user
    let registeredBy = null;
    if (req.user && req.user._id) registeredBy = req.user._id;
    else if (req.user && req.user.email) {
      const u = await User.findOne({ email: req.user.email });
      if (u) registeredBy = u._id;
    }
    if (!registeredBy) return res.status(401).json({ message: 'Unable to identify user' });

    // Overlap check
    try {
      const targetRange = computeEventRange('workshop', workshop);
      if (targetRange) {
        const otherRegs = await EventRegistration.find({ status: { $in: ['registered','attended'] }, $or: [ { registeredBy }, { registrantEmail: email.toLowerCase() }, { registrantId: idNumber.trim() } ] }).lean();
        for (const or of otherRegs) {
          if (or.eventType === 'workshop' && or.eventId.toString() === workshopId) continue;
          let otherEvent = null;
          if (or.eventType === 'workshop') otherEvent = await Workshop.findById(or.eventId).lean();
          else if (or.eventType === 'trip') otherEvent = await Trip.findById(or.eventId).lean();
          else if (or.eventType === 'gymSession') otherEvent = await GymSession.findById(or.eventId).lean();
          const otherRange = computeEventRange(or.eventType, otherEvent);
          if (!otherRange) continue;
          if (targetRange.start < otherRange.end && otherRange.start < targetRange.end) {
            const otherName = otherEvent?.name || (otherEvent?.type ? `${otherEvent.type} session` : 'an event');
            return res.status(400).json({ message: `Time conflict with another registered event (${or.eventType}): ${otherName} (${otherRange.start.toISOString()} - ${otherRange.end.toISOString()})` });
          }
        }
      }
    } catch (e) {
      console.warn('Overlap check failed, continuing without block:', e.message || e);
    }

    // create registration
    const registration = new EventRegistration({ eventType: 'workshop', eventId: workshopId, eventTypeModel: 'Workshop', registrantName: name.trim(), registrantEmail: email.toLowerCase().trim(), registrantId: idNumber.trim(), registrantRole: userRole, registeredBy, status: 'registered' });
    await registration.save();
    workshop.registeredCount = (workshop.registeredCount || 0) + 1;
    await workshop.save();

    console.log(`✅ Workshop registration: ${name} registered for ${workshop.name}`);

    return res.status(201).json({ success: true, message: 'Successfully registered for the workshop', registration: { id: registration._id, eventType: 'workshop', eventName: workshop.name, registrantName: registration.registrantName, registrantEmail: registration.registrantEmail, registeredAt: registration.registeredAt } });

  } catch (err) {
    console.error('Error registering for workshop:', err);
    if (err.code === 11000) return res.status(400).json({ message: 'You are already registered for this workshop' });
    return res.status(500).json({ message: 'Server error during registration' });
  }
};
 

// Register for a trip
const registerForTrip = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { name, email, idNumber } = req.body;

    // Validate required fields
    if (!name || !email || !idNumber) {
      return res.status(400).json({ 
        message: 'All fields are required: name, email, idNumber' 
      });
    }

    // Get the trip
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    // Check if trip is archived
    if (trip.archived) {
      return res.status(400).json({ 
        message: 'This trip has been archived and is no longer available for registration' 
      });
    }

    // Check if trip is available (not cancelled)
    if (trip.status === 'cancelled') {
      return res.status(400).json({ 
        message: 'This trip is not available for registration' 
      });
    }

    // Check if registration deadline has passed
    const now = new Date();
    if (trip.registrationDeadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline has passed for this trip' 
      });
    }

    // Check capacity
    const currentRegistrations = await EventRegistration.countDocuments({
      eventType: 'trip',
      eventId: tripId,
      status: { $in: ['registered', 'attended'] }
    });

    if (currentRegistrations >= trip.capacity) {
      return res.status(400).json({ 
        success: false,
        message: 'Trip is at full capacity',
        waitlistAvailable: true
      });
    }

    // Get user role from session
    let userRole = 'student'; // default
    if (req.user && req.user.role) {
      userRole = req.user.role;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        userRole = user.role;
      }
    }

    // Validate user role
    if (!['student', 'staff', 'ta', 'professor'].includes(userRole)) {
      return res.status(403).json({ 
        message: 'Only students, staff, TA, and professors can register for trips' 
      });
    }

    // Check if user's role is allowed for this trip
    if (trip.allowedRoles && trip.allowedRoles.length > 0) {
      if (!trip.allowedRoles.includes(userRole)) {
        return res.status(403).json({ 
          message: `This trip is restricted to: ${trip.allowedRoles.join(', ')}. Your role (${userRole}) is not allowed.` 
        });
      }
    }

    // Check for duplicate registration
    const existingRegistration = await EventRegistration.findOne({
      eventType: 'trip',
      eventId: tripId,
      $or: [
        { registrantEmail: email.toLowerCase() },
        { registrantId: idNumber }
      ]
    });

    if (existingRegistration) {
      return res.status(400).json({ 
        message: 'You are already registered for this trip' 
      });
    }

    // Get the user who is registering
    let registeredBy = null;
    if (req.user && req.user._id) {
      registeredBy = req.user._id;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        registeredBy = user._id;
      }
    }

    if (!registeredBy) {
      return res.status(401).json({ 
        message: 'Unable to identify user' 
      });
    }

    // Overlap check for gym session
    try {
      const targetRange = computeEventRange('gymSession', gymSession);
      if (targetRange) {
        const otherRegs = await EventRegistration.find({ status: { $in: ['registered','attended'] }, $or: [ { registeredBy }, { registrantEmail: email.toLowerCase() }, { registrantId: idNumber.trim() } ] }).lean();
        for (const or of otherRegs) {
          if (or.eventType === 'gymSession' && or.eventId.toString() === gymSessionId) continue;
          let otherEvent = null;
          if (or.eventType === 'workshop') otherEvent = await Workshop.findById(or.eventId).lean();
          else if (or.eventType === 'trip') otherEvent = await Trip.findById(or.eventId).lean();
          else if (or.eventType === 'gymSession') otherEvent = await GymSession.findById(or.eventId).lean();
          const otherRange = computeEventRange(or.eventType, otherEvent);
          if (!otherRange) continue;
          if (targetRange.start < otherRange.end && otherRange.start < targetRange.end) {
            const otherName = otherEvent?.name || (otherEvent?.type ? `${otherEvent.type} session` : 'an event');
            return res.status(400).json({ message: `Time conflict with another registered event (${or.eventType}): ${otherName} (${otherRange.start.toISOString()} - ${otherRange.end.toISOString()})` });
          }
        }
      }
    } catch (e) {
      console.warn('Gym overlap check failed, continuing without block:', e.message || e);
    }

    

    

    // Overlap check for trip
    try {
      const targetRange = computeEventRange('trip', trip);
      if (targetRange) {
        const otherRegs = await EventRegistration.find({ status: { $in: ['registered','attended'] }, $or: [ { registeredBy }, { registrantEmail: email.toLowerCase() }, { registrantId: idNumber.trim() } ] }).lean();
        for (const or of otherRegs) {
          if (or.eventType === 'trip' && or.eventId.toString() === tripId) continue;
          let otherEvent = null;
          if (or.eventType === 'workshop') otherEvent = await Workshop.findById(or.eventId).lean();
          else if (or.eventType === 'trip') otherEvent = await Trip.findById(or.eventId).lean();
          else if (or.eventType === 'gymSession') otherEvent = await GymSession.findById(or.eventId).lean();
          const otherRange = computeEventRange(or.eventType, otherEvent);
          if (!otherRange) continue;
          if (targetRange.start < otherRange.end && otherRange.start < targetRange.end) {
            const otherName = otherEvent?.name || (otherEvent?.type ? `${otherEvent.type} session` : 'an event');
            return res.status(400).json({ message: `Time conflict with another registered event (${or.eventType}): ${otherName} (${otherRange.start.toISOString()} - ${otherRange.end.toISOString()})` });
          }
        }
      }
    } catch (e) {
      console.warn('Trip overlap check failed, continuing without block:', e.message || e);
    }

    // Create registration
    const registration = new EventRegistration({
      eventType: 'trip',
      eventId: tripId,
      eventTypeModel: 'Trip',
      registrantName: name.trim(),
      registrantEmail: email.toLowerCase().trim(),
      registrantId: idNumber.trim(),
      registrantRole: userRole,
      registeredBy: registeredBy,
      status: 'registered',
      priceAtRegistration: trip.price
    });

    await registration.save();

    // Update trip registeredCount
    trip.registeredCount = (trip.registeredCount || 0) + 1;
    await trip.save();

    console.log(`✅ Trip registration: ${name} registered for ${trip.name}`);

    res.status(201).json({
      success: true,
      message: 'Successfully registered for the trip',
      registration: {
        id: registration._id,
        eventType: 'trip',
        eventName: trip.name,
        registrantName: registration.registrantName,
        registrantEmail: registration.registrantEmail,
        registeredAt: registration.registeredAt
      }
    });

  } catch (err) {
    console.error('Error registering for trip:', err);
    if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'You are already registered for this trip' 
      });
    }
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// Register for a gym session
const registerForGymSession = async (req, res) => {
  try {
    const { gymSessionId } = req.params;
    const { name, email, idNumber } = req.body;

    console.log(`📝 [GYM SESSION REGISTRATION] Request received for gymSessionId: ${gymSessionId}`);
    console.log(`📝 [GYM SESSION REGISTRATION] Body:`, { name, email, idNumber: idNumber ? '***' : undefined });

    // Validate required fields
    if (!name || !email || !idNumber) {
      return res.status(400).json({ 
        message: 'All fields are required: name, email, idNumber' 
      });
    }

    // Validate gymSessionId
    if (!gymSessionId) {
      return res.status(400).json({ 
        message: 'Gym session ID is required' 
      });
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(gymSessionId)) {
      console.error(`❌ [GYM SESSION REGISTRATION] Invalid ObjectId format: ${gymSessionId}`);
      return res.status(400).json({ 
        message: 'Invalid gym session ID format' 
      });
    }

    // Convert to ObjectId to ensure proper handling
    const gymSessionObjectId = new mongoose.Types.ObjectId(gymSessionId);

    // Get the gym session
    const gymSession = await GymSession.findById(gymSessionObjectId);
    if (!gymSession) {
      console.error(`❌ [GYM SESSION REGISTRATION] Gym session not found: ${gymSessionId}`);
      return res.status(404).json({ message: 'Gym session not found' });
    }

    console.log(`✅ [GYM SESSION REGISTRATION] Found gym session:`, {
      id: gymSession._id,
      type: gymSession.type,
      date: gymSession.date,
      time: gymSession.time,
      status: gymSession.status,
      maxParticipants: gymSession.maxParticipants,
      registeredCount: gymSession.registeredCount
    });

    // Check if gym session is archived
    if (gymSession.archived) {
      return res.status(400).json({ 
        message: 'This gym session has been archived and is no longer available for registration' 
      });
    }

    // Check if gym session is available (not cancelled)
    if (gymSession.status === 'cancelled' || gymSession.status === 'completed') {
      return res.status(400).json({ 
        message: 'This gym session is not available for registration' 
      });
    }

    // Check if gym session has already started
    const now = new Date();
    let sessionDate;
    
    // Handle date - could be Date object or string
    if (gymSession.date instanceof Date) {
      sessionDate = new Date(gymSession.date);
    } else if (typeof gymSession.date === 'string') {
      sessionDate = new Date(gymSession.date);
    } else {
      console.error(`❌ [GYM SESSION REGISTRATION] Invalid date format:`, gymSession.date);
      return res.status(400).json({ 
        message: 'Invalid gym session date format' 
      });
    }

    // Validate date
    if (isNaN(sessionDate.getTime())) {
      console.error(`❌ [GYM SESSION REGISTRATION] Invalid date:`, gymSession.date);
      return res.status(400).json({ 
        message: 'Invalid gym session date' 
      });
    }

    // Parse time - handle various formats and missing values
    let hours = 0;
    let minutes = 0;
    
    if (gymSession.time) {
      if (typeof gymSession.time === 'string' && gymSession.time.trim()) {
        const timeParts = gymSession.time.trim().split(':');
        if (timeParts.length >= 2) {
          hours = parseInt(timeParts[0], 10) || 0;
          minutes = parseInt(timeParts[1], 10) || 0;
        } else {
          console.warn(`⚠️ [GYM SESSION REGISTRATION] Time format might be incorrect: "${gymSession.time}". Using default 00:00`);
        }
      } else if (gymSession.time instanceof Date) {
        // If time is a Date object, extract hours and minutes
        hours = gymSession.time.getHours();
        minutes = gymSession.time.getMinutes();
      } else {
        console.warn(`⚠️ [GYM SESSION REGISTRATION] Time is not a string:`, typeof gymSession.time, gymSession.time);
      }
    } else {
      console.warn(`⚠️ [GYM SESSION REGISTRATION] Time field is missing or empty. Using default 00:00`);
    }
    
    // Validate parsed time values
    if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      console.error(`❌ [GYM SESSION REGISTRATION] Invalid time values after parsing:`, { 
        hours, 
        minutes, 
        originalTime: gymSession.time,
        timeType: typeof gymSession.time
      });
      return res.status(400).json({ 
        message: 'Invalid gym session time values' 
      });
    }

    sessionDate.setHours(hours, minutes, 0, 0);
    
    console.log(`⏰ [GYM SESSION REGISTRATION] Parsed time:`, {
      originalTime: gymSession.time,
      hours,
      minutes,
      sessionDateTime: sessionDate.toISOString()
    });
    
    console.log(`📅 [GYM SESSION REGISTRATION] Session date/time:`, {
      sessionDate: sessionDate.toISOString(),
      now: now.toISOString(),
      hasStarted: sessionDate < now
    });
    
    if (sessionDate < now) {
      return res.status(400).json({ 
        message: 'This gym session has already started or passed' 
      });
    }

    // Check capacity
    const currentRegistrations = await EventRegistration.countDocuments({
      eventType: 'gymSession',
      eventId: gymSessionId,
      status: { $in: ['registered', 'attended'] }
    });

    if (currentRegistrations >= gymSession.maxParticipants) {
      return res.status(400).json({ 
        success: false,
        message: 'Gym session is at full capacity',
        waitlistAvailable: true
      });
    }

    // Get user role from session
    let userRole = 'student'; // default
    if (req.user && req.user.role) {
      userRole = req.user.role;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        userRole = user.role;
      }
    }

    // Validate user role
    if (!['student', 'staff', 'ta', 'professor'].includes(userRole)) {
      return res.status(403).json({ 
        message: 'Only students, staff, TA, and professors can register for gym sessions' 
      });
    }

    // Check if user's role is allowed for this gym session
    if (gymSession.allowedRoles && gymSession.allowedRoles.length > 0) {
      if (!gymSession.allowedRoles.includes(userRole)) {
        return res.status(403).json({ 
          message: `This gym session is restricted to: ${gymSession.allowedRoles.join(', ')}. Your role (${userRole}) is not allowed.` 
        });
      }
    }

    // Check for duplicate registration
    const existingRegistration = await EventRegistration.findOne({
      eventType: 'gymSession',
      eventId: gymSessionId,
      $or: [
        { registrantEmail: email.toLowerCase() },
        { registrantId: idNumber }
      ]
    });

    if (existingRegistration) {
      return res.status(400).json({ 
        message: 'You are already registered for this gym session' 
      });
    }

    // Get the user who is registering
    let registeredBy = null;
    if (req.user && req.user._id) {
      registeredBy = req.user._id;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        registeredBy = user._id;
      }
    }

    if (!registeredBy) {
      return res.status(401).json({ 
        message: 'Unable to identify user' 
      });
    }

    // Create registration
    const registration = new EventRegistration({
      eventType: 'gymSession',
      eventId: gymSessionId,
      eventTypeModel: 'GymSession',
      registrantName: name.trim(),
      registrantEmail: email.toLowerCase().trim(),
      registrantId: idNumber.trim(),
      registrantRole: userRole,
      registeredBy: registeredBy,
      status: 'registered',
      paymentStatus: 'not_required' // Gym sessions don't require payment
    });

    await registration.save();

    // Update gym session registeredCount without triggering full validation
    // Use updateOne to avoid validation errors if the gym session has invalid data
    await GymSession.updateOne(
      { _id: gymSessionObjectId },
      { $inc: { registeredCount: 1 } }
    );

    console.log(`✅ Gym session registration: ${name} registered for ${gymSession.type} session on ${gymSession.date}`);

    res.status(201).json({
      success: true,
      message: 'Successfully registered for the gym session',
      registration: {
        id: registration._id,
        eventType: 'gymSession',
        eventName: `${gymSession.type} session`,
        registrantName: registration.registrantName,
        registrantEmail: registration.registrantEmail,
        registeredAt: registration.registeredAt
      }
    });

  } catch (err) {
    console.error('❌ [GYM SESSION REGISTRATION] Error:', err);
    console.error('❌ [GYM SESSION REGISTRATION] Error stack:', err.stack);
    if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'You are already registered for this gym session' 
      });
    }
    res.status(500).json({ 
      message: 'Server error during registration',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Get all registrations for the current user
const getMyRegistrations = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ 
        message: 'User not authenticated' 
      });
    }

    // Get all registrations for this user
    const registrations = await EventRegistration.find({
      registeredBy: userId,
      status: { $in: ['registered', 'attended'] } // Only show active registrations
    })
      .sort({ registeredAt: -1 })
      .lean();

    // Fetch full event details for each registration
    const eventsWithDetails = [];
    const now = new Date();

    for (const registration of registrations) {
      let event = null;
      let eventDetails = null;

      // Get eventId - it's stored as ObjectId in the registration
      const eventId = registration.eventId;

      if (registration.eventType === 'workshop') {
        event = await Workshop.findById(eventId).lean();
        if (event) {
          eventDetails = {
            id: event._id,
            type: 'workshop',
            name: event.name,
            startDate: event.startDate,
            endDate: event.endDate,
            location: event.location,
            description: event.description,
            price: event.price || 0,
            capacity: event.capacity,
            registeredCount: event.registeredCount || 0,
            status: event.status,
            registrationDeadline: event.registrationDeadline
          };
        }
      } else if (registration.eventType === 'trip') {
        event = await Trip.findById(eventId).lean();
        if (event) {
          eventDetails = {
            id: event._id,
            type: 'trip',
            name: event.name,
            startDate: event.startDate,
            endDate: event.endDate,
            location: event.location,
            description: event.description,
            price: event.price,
            capacity: event.capacity,
            registeredCount: event.registeredCount || 0,
            status: event.status,
            registrationDeadline: event.registrationDeadline
          };
        }
      } else if (registration.eventType === 'specialEvent') {
        event = await SpecialEvent.findById(eventId).lean();
        if (event) {
          eventDetails = {
            id: event._id,
            type: 'specialEvent',
            name: event.name,
            date: event.date,
            time: event.time,
            location: event.location,
            description: event.description,
            capacity: event.capacity,
            registeredCount: event.registeredCount || 0,
            status: event.status,
            registrationDeadline: event.registrationDeadline,
            eventType: event.type
          };
        }
      } else if (registration.eventType === 'gymSession') {
        event = await GymSession.findById(eventId).lean();
        if (event) {
          // Gym sessions don't have name, startDate, endDate, location, description, price, or registrationDeadline
          // Construct name from type and date/time
          const sessionDate = new Date(event.date);
          const sessionName = `${event.type.charAt(0).toUpperCase() + event.type.slice(1)} Session - ${sessionDate.toLocaleDateString()} ${event.time}`;
          
          // Calculate end date from start date and duration
          const startDateTime = new Date(event.date);
          const [hours, minutes] = event.time.split(':').map(Number);
          startDateTime.setHours(hours, minutes, 0, 0);
          const endDateTime = new Date(startDateTime.getTime() + event.duration * 60000);
          
          eventDetails = {
            id: event._id,
            type: 'gymSession',
            name: sessionName,
            startDate: startDateTime,
            endDate: endDateTime,
            location: null, // Gym sessions don't have location
            description: `${event.type} session on ${sessionDate.toLocaleDateString()} at ${event.time}`,
            price: 0, // Gym sessions are free
            capacity: event.maxParticipants,
            registeredCount: event.registeredCount || 0,
            status: event.status,
            registrationDeadline: null // Gym sessions don't have registration deadline
          };
        }
      }

      if (eventDetails) {
        // Determine if event is upcoming or past
        const isUpcoming = new Date(eventDetails.startDate) > now;
        const isPast = new Date(eventDetails.endDate) < now;
        const isOngoing = new Date(eventDetails.startDate) <= now && new Date(eventDetails.endDate) >= now;

        eventsWithDetails.push({
          registrationId: registration._id,
          registrationDate: registration.registeredAt,
          registrationStatus: registration.status,
          paymentStatus: registration.paymentStatus || 'pending',
          eventStatus: isUpcoming ? 'upcoming' : isPast ? 'past' : 'ongoing',
          ...eventDetails
        });
      }
    }

    // Separate into upcoming and past
    const upcoming = eventsWithDetails.filter(e => e.eventStatus === 'upcoming' || e.eventStatus === 'ongoing');
    const past = eventsWithDetails.filter(e => e.eventStatus === 'past');

    // Sort upcoming by start date (earliest first)
    upcoming.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    
    // Sort past by end date (most recent first)
    past.sort((a, b) => new Date(b.endDate) - new Date(a.endDate));

    console.log(`✅ Fetched ${eventsWithDetails.length} registrations for user ${userId}`);

    res.status(200).json({
      success: true,
      registrations: {
        upcoming,
        past,
        all: eventsWithDetails
      },
      counts: {
        upcoming: upcoming.length,
        past: past.length,
        total: eventsWithDetails.length
      }
    });

  } catch (err) {
    console.error('Error fetching user registrations:', err);
    res.status(500).json({ message: 'Server error fetching registrations' });
  }
};

// Cancel registration and refund to wallet
const cancelRegistration = async (req, res) => {
  try {
    const { registrationId } = req.params;
    const userId = req.user._id;

    // Find registration
    const registration = await EventRegistration.findById(registrationId)
      .populate('registeredBy');

    if (!registration) {
      return res.status(404).json({ 
        success: false,
        message: 'Registration not found' 
      });
    }

    // Verify user owns this registration
    if (registration.registeredBy._id.toString() !== userId.toString()) {
      return res.status(403).json({ 
        success: false,
        message: 'You can only cancel your own registrations' 
      });
    }

    // Check if already cancelled
    if (registration.status === 'cancelled') {
      return res.status(400).json({ 
        success: false,
        message: 'This registration has already been cancelled' 
      });
    }

    // Get event details to check start date
    let event = null;
    let eventStartDate = null;
    let eventName = '';
    
    if (registration.eventType === 'workshop') {
      event = await Workshop.findById(registration.eventId);
      if (event) {
        eventStartDate = event.startDate;
        eventName = event.name;
      }
    } else if (registration.eventType === 'trip') {
      event = await Trip.findById(registration.eventId);
      if (event) {
        eventStartDate = event.startDate;
        eventName = event.name;
      }
    } else if (registration.eventType === 'gymSession') {
      event = await GymSession.findById(registration.eventId);
      if (event) {
        // For gym sessions, combine date and time
        const sessionDate = new Date(event.date);
        if (event.time) {
          const timeParts = event.time.split(':');
          const hours = parseInt(timeParts[0], 10) || 0;
          const minutes = parseInt(timeParts[1], 10) || 0;
          sessionDate.setHours(hours, minutes, 0, 0);
        }
        eventStartDate = sessionDate;
        eventName = `${event.type} Session`;
      }
    } else if (registration.eventType === 'specialEvent') {
      event = await SpecialEvent.findById(registration.eventId);
      if (event) {
        // For special events, combine date and time
        const eventDate = new Date(event.date);
        if (event.time) {
          const timeParts = event.time.split(':');
          const hours = parseInt(timeParts[0], 10) || 0;
          const minutes = parseInt(timeParts[1], 10) || 0;
          eventDate.setHours(hours, minutes, 0, 0);
        }
        eventStartDate = eventDate;
        eventName = event.name;
      }
    }

    if (!event || !eventStartDate) {
      return res.status(404).json({ 
        success: false,
        message: 'Event not found' 
      });
    }

    // Check if event has already started
    // For Special Events, allow cancellation up to 48 hours before the event
    const now = new Date();
    const hoursUntilEvent = (eventStartDate - now) / (1000 * 60 * 60);
    
    if (registration.eventType === 'specialEvent') {
      if (hoursUntilEvent < 48) {
        return res.status(400).json({ 
          success: false,
          message: 'Cancellation is only allowed up to 48 hours before the event starts' 
        });
      }
    } else {
      if (eventStartDate <= now) {
        return res.status(400).json({ 
          success: false,
          message: 'Cancellation is only allowed before the event starts' 
        });
      }
    }

    // Get payment if exists
    let payment = null;
    let refundAmount = 0;
    
    if (registration.paymentId) {
      payment = await Payment.findById(registration.paymentId);
      if (payment && payment.status === 'completed') {
        refundAmount = payment.amount;
      }
    }

    // Refund to wallet if payment was made
    if (refundAmount > 0) {
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ 
          success: false,
          message: 'User not found' 
        });
      }

      // Add refund to wallet
      user.wallet.balance = (user.wallet.balance || 0) + refundAmount;
      user.wallet.lastUpdated = new Date();
      await user.save();

      // Update payment status
      payment.status = 'refunded';
      payment.refundedAt = new Date();
      payment.refundReason = 'Registration cancelled by user';
      await payment.save();

      console.log(`✅ Refunded $${refundAmount} to wallet for user ${userId}`);
    }

    // Update registration status
    registration.status = 'cancelled';
    if (refundAmount > 0) {
      registration.paymentStatus = 'refunded';
    }
    await registration.save();

    // Decrement registeredCount on event
    if (registration.eventType === 'workshop') {
      await Workshop.updateOne(
        { _id: registration.eventId },
        { $inc: { registeredCount: -1 } }
      );
    } else if (registration.eventType === 'trip') {
      await Trip.updateOne(
        { _id: registration.eventId },
        { $inc: { registeredCount: -1 } }
      );
    } else if (registration.eventType === 'gymSession') {
      await GymSession.updateOne(
        { _id: registration.eventId },
        { $inc: { registeredCount: -1 } }
      );
    } else if (registration.eventType === 'specialEvent') {
      await SpecialEvent.updateOne(
        { _id: registration.eventId },
        { $inc: { registeredCount: -1 } }
      );
    }

    // Send cancellation confirmation email
    const user = await User.findById(userId);
    if (user && user.email) {
      await sendCancellationConfirmationEmail(
        user.email,
        user.firstName || 'User',
        eventName,
        refundAmount,
        eventStartDate
      );
    }

    // Promote next waitlist member if available
    try {
      await promoteNextWaitlistMember(registration.eventType, registration.eventId);
    } catch (waitlistError) {
      console.error('Error promoting waitlist member:', waitlistError);
      // Don't fail the cancellation if waitlist promotion fails
    }

    console.log(`✅ Registration ${registrationId} cancelled successfully`);

    res.status(200).json({
      success: true,
      message: 'Registration cancelled successfully',
      refundAmount: refundAmount,
      refundedToWallet: refundAmount > 0
    });

  } catch (err) {
    console.error('Error cancelling registration:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error cancelling registration' 
    });
  }
};

// Get event registrations (admin/event office)
const getEventRegistrations = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;

    // Validate event type
    if (!['workshop', 'trip', 'gymSession', 'specialEvent'].includes(eventType)) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid event type' 
      });
    }

    // Get all registrations for this event
    const registrations = await EventRegistration.find({
      eventType,
      eventId,
      status: { $in: ['registered', 'attended'] }
    })
      .populate('registeredBy', 'firstName lastName email role')
      .sort({ registeredAt: -1 }) // Newest first
      .lean();

    // Format registrations data
    const registrationsData = registrations.map(reg => ({
      id: reg._id,
      registrationId: reg._id,
      userId: reg.registeredBy?._id || null,
      userName: reg.registeredBy 
        ? `${reg.registeredBy.firstName} ${reg.registeredBy.lastName}` 
        : reg.registrantName,
      userEmail: reg.registeredBy?.email || reg.registrantEmail,
      userRole: reg.registeredBy?.role || reg.registrantRole,
      registrantName: reg.registrantName,
      registrantEmail: reg.registrantEmail,
      registrantId: reg.registrantId,
      registrantRole: reg.registrantRole,
      status: reg.status,
      paymentStatus: reg.paymentStatus,
      registeredAt: reg.registeredAt,
      updatedAt: reg.updatedAt
    }));

    console.log(`✅ Retrieved ${registrationsData.length} registrations for ${eventType} ${eventId}`);

    res.status(200).json({
      success: true,
      registrations: registrationsData,
      total: registrationsData.length
    });

  } catch (err) {
    console.error('Error getting event registrations:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error getting event registrations' 
    });
  }
};

// Register for a Special Event
const registerForSpecialEvent = async (req, res) => {
  try {
    const { specialEventId } = req.params;
    const { name, email, idNumber } = req.body;

    // Validate required fields
    if (!name || !email || !idNumber) {
      return res.status(400).json({ 
        message: 'All fields are required: name, email, idNumber' 
      });
    }

    // Get the special event
    const specialEvent = await SpecialEvent.findById(specialEventId);
    if (!specialEvent) {
      return res.status(404).json({ message: 'Special Event not found' });
    }

    // Check if registration deadline has passed
    const now = new Date();
    if (specialEvent.registrationDeadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline has passed for this Special Event' 
      });
    }

    // Check capacity
    const currentRegistrations = await EventRegistration.countDocuments({
      eventType: 'specialEvent',
      eventId: specialEventId,
      status: { $in: ['registered', 'attended'] }
    });

    if (currentRegistrations >= specialEvent.capacity) {
      return res.status(400).json({ 
        success: false,
        message: 'Special Event is at full capacity'
      });
    }

    // Get user role from session
    let userRole = 'student'; // default
    if (req.user && req.user.role) {
      userRole = req.user.role;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        userRole = user.role;
      }
    }

    // Validate user role
    if (!['student', 'staff', 'ta', 'professor'].includes(userRole)) {
      return res.status(403).json({ 
        message: 'Only students, staff, TA, and professors can register for Special Events' 
      });
    }

    // Check for duplicate registration
    const existingRegistration = await EventRegistration.findOne({
      eventType: 'specialEvent',
      eventId: specialEventId,
      $or: [
        { registrantEmail: email.toLowerCase() },
        { registrantId: idNumber }
      ]
    });

    if (existingRegistration) {
      return res.status(400).json({ 
        message: 'You are already registered for this Special Event' 
      });
    }

    // Get the user who is registering
    let registeredBy = null;
    if (req.user && req.user._id) {
      registeredBy = req.user._id;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        registeredBy = user._id;
      }
    }

    if (!registeredBy) {
      return res.status(401).json({ 
        message: 'Unable to identify user' 
      });
    }

    // Create registration
    const registration = new EventRegistration({
      eventType: 'specialEvent',
      eventId: specialEventId,
      eventTypeModel: 'SpecialEvent',
      registrantName: name.trim(),
      registrantEmail: email.toLowerCase().trim(),
      registrantId: idNumber.trim(),
      registrantRole: userRole,
      registeredBy: registeredBy,
      status: 'registered',
      paymentStatus: 'not_required' // Special Events don't require payment
    });

    await registration.save();

    // Update special event registeredCount
    await SpecialEvent.updateOne(
      { _id: specialEventId },
      { $inc: { registeredCount: 1 } }
    );

    console.log(`✅ Special Event registration: ${name} registered for ${specialEvent.name}`);

    res.status(201).json({
      success: true,
      message: 'Successfully registered for the Special Event',
      registration: {
        id: registration._id,
        eventType: 'specialEvent',
        eventName: specialEvent.name,
        registrantName: registration.registrantName,
        registrantEmail: registration.registrantEmail,
        registeredAt: registration.registeredAt
      }
    });

  } catch (err) {
    console.error('Error registering for special event:', err);
    if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'You are already registered for this Special Event' 
      });
    }
    res.status(500).json({ 
      message: 'Server error during registration'
    });
  }
};

module.exports = {
  registerForWorkshop,
  registerForTrip,
  registerForGymSession,
  registerForSpecialEvent,
  getMyRegistrations,
  cancelRegistration,
  getEventRegistrations
};

