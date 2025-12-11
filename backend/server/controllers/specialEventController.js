const SpecialEvent = require('../models/SpecialEvent');
const User = require('../models/User');
const EventRegistration = require('../models/EventRegistration');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');

// Create a new Special Event
const createSpecialEvent = async (req, res) => {
  try {
    const { name, type, date, time, location, description, capacity, registrationDeadline } = req.body;

    // Validate required fields
    if (!name || !type || !date || !time || !location || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All fields are required: name, type, date, time, location, description, capacity, registrationDeadline' 
      });
    }

    // Validate capacity
    if (capacity < 1) {
      return res.status(400).json({ 
        message: 'Capacity must be at least 1' 
      });
    }

    // Validate dates
    const eventDate = new Date(date);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(eventDate.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (deadline >= eventDate) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the event date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Get the event office user who created this event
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

    // Determine status based on date
    let status = 'upcoming';
    if (eventDate <= now) {
      status = 'ongoing';
    }
    if (eventDate < now) {
      status = 'completed';
    }

    // Create new special event
    const specialEvent = new SpecialEvent({
      name: name.trim(),
      type: type.trim(),
      date: eventDate,
      time: time.trim(),
      location: location.trim(),
      description: description.trim(),
      capacity: parseInt(capacity),
      registrationDeadline: deadline,
      createdBy: createdBy,
      status: status
    });

    await specialEvent.save();

    // Send notifications to eligible users about the new event
    try {
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor'],
        'new_event',
        'New Special Event',
        `A new special event "${specialEvent.name}" has been added. Check it out!`,
        'specialEvent',
        specialEvent._id
      );
    } catch (notifErr) {
      console.error('Error sending new event notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Special Event created: ${specialEvent.name} by ${req.user.email}`);

    res.status(201).json({
      message: 'Special Event created successfully',
      specialEvent: {
        id: specialEvent._id,
        name: specialEvent.name,
        type: specialEvent.type,
        date: specialEvent.date,
        time: specialEvent.time,
        location: specialEvent.location,
        description: specialEvent.description,
        capacity: specialEvent.capacity,
        registrationDeadline: specialEvent.registrationDeadline,
        status: specialEvent.status,
        registeredCount: specialEvent.registeredCount,
        createdAt: specialEvent.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating special event:', err);
    res.status(500).json({ message: 'Server error during special event creation' });
  }
};

// Get all Special Events created by the current Event Office user
const getMySpecialEvents = async (req, res) => {
  try {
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

    const specialEvents = await SpecialEvent.find({ createdBy })
      .sort({ date: 1 })
      .lean();

    const eventsWithDetails = await Promise.all(
      specialEvents.map(async (event) => {
        const registrationCount = await EventRegistration.countDocuments({
          eventType: 'specialEvent',
          eventId: event._id,
          status: { $in: ['registered', 'attended'] }
        });

        return {
          id: event._id,
          name: event.name,
          type: event.type,
          date: event.date,
          time: event.time,
          location: event.location,
          description: event.description,
          capacity: event.capacity,
          registrationDeadline: event.registrationDeadline,
          status: event.status,
          registeredCount: registrationCount,
          remainingCapacity: Math.max(0, event.capacity - registrationCount),
          createdAt: event.createdAt,
          updatedAt: event.updatedAt
        };
      })
    );

    res.status(200).json({
      success: true,
      specialEvents: eventsWithDetails
    });

  } catch (err) {
    console.error('Error fetching special events:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching special events' 
    });
  }
};

// Get all Special Events (for Students/Staff/TA/Professor)
const getAllSpecialEvents = async (req, res) => {
  try {
    const now = new Date();
    
    const specialEvents = await SpecialEvent.find({
      status: { $in: ['upcoming', 'ongoing'] },
      registrationDeadline: { $gte: now }
    })
      .sort({ date: 1 })
      .lean();

    const eventsWithDetails = await Promise.all(
      specialEvents.map(async (event) => {
        const registrationCount = await EventRegistration.countDocuments({
          eventType: 'specialEvent',
          eventId: event._id,
          status: { $in: ['registered', 'attended'] }
        });

        // Check if current user is registered
        let isRegistered = false;
        if (req.user && req.user._id) {
          const userRegistration = await EventRegistration.findOne({
            eventType: 'specialEvent',
            eventId: event._id,
            registeredBy: req.user._id,
            status: { $in: ['registered', 'attended'] }
          });
          isRegistered = !!userRegistration;
        }

        return {
          id: event._id,
          name: event.name,
          type: event.type,
          date: event.date,
          time: event.time,
          location: event.location,
          description: event.description,
          capacity: event.capacity,
          registrationDeadline: event.registrationDeadline,
          status: event.status,
          registeredCount: registrationCount,
          remainingCapacity: Math.max(0, event.capacity - registrationCount),
          isRegistered: isRegistered,
          isFull: registrationCount >= event.capacity,
          canRegister: !isRegistered && registrationCount < event.capacity && event.registrationDeadline > now
        };
      })
    );

    res.status(200).json({
      success: true,
      specialEvents: eventsWithDetails
    });

  } catch (err) {
    console.error('Error fetching all special events:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching special events' 
    });
  }
};

// Get a single Special Event by ID
const getSpecialEventById = async (req, res) => {
  try {
    const { specialEventId } = req.params;

    const specialEvent = await SpecialEvent.findById(specialEventId);
    if (!specialEvent) {
      return res.status(404).json({ 
        success: false,
        message: 'Special Event not found' 
      });
    }

    const registrationCount = await EventRegistration.countDocuments({
      eventType: 'specialEvent',
      eventId: specialEvent._id,
      status: { $in: ['registered', 'attended'] }
    });

    // Check if current user is registered
    let isRegistered = false;
    let userRegistration = null;
    if (req.user && req.user._id) {
      userRegistration = await EventRegistration.findOne({
        eventType: 'specialEvent',
        eventId: specialEvent._id,
        registeredBy: req.user._id,
        status: { $in: ['registered', 'attended'] }
      });
      isRegistered = !!userRegistration;
    }

    res.status(200).json({
      success: true,
      specialEvent: {
        id: specialEvent._id,
        name: specialEvent.name,
        type: specialEvent.type,
        date: specialEvent.date,
        time: specialEvent.time,
        location: specialEvent.location,
        description: specialEvent.description,
        capacity: specialEvent.capacity,
        registrationDeadline: specialEvent.registrationDeadline,
        status: specialEvent.status,
        registeredCount: registrationCount,
        remainingCapacity: Math.max(0, specialEvent.capacity - registrationCount),
        isRegistered: isRegistered,
        userRegistrationId: userRegistration ? userRegistration._id : null,
        isFull: registrationCount >= specialEvent.capacity,
        canRegister: !isRegistered && registrationCount < specialEvent.capacity && specialEvent.registrationDeadline > new Date(),
        createdAt: specialEvent.createdAt,
        updatedAt: specialEvent.updatedAt
      }
    });

  } catch (err) {
    console.error('Error fetching special event:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching special event' 
    });
  }
};

// Update a Special Event (only if registration deadline hasn't passed)
const updateSpecialEvent = async (req, res) => {
  try {
    const { specialEventId } = req.params;
    const { name, type, date, time, location, description, capacity, registrationDeadline } = req.body;

    const specialEvent = await SpecialEvent.findById(specialEventId);
    if (!specialEvent) {
      return res.status(404).json({ 
        message: 'Special Event not found' 
      });
    }

    // Check if registration deadline has passed
    const now = new Date();
    if (specialEvent.registrationDeadline < now) {
      return res.status(400).json({ 
        message: 'Cannot update Special Event: registration deadline has passed' 
      });
    }

    // Verify the user created this event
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

    if (!createdBy || specialEvent.createdBy.toString() !== createdBy.toString()) {
      return res.status(403).json({ 
        message: 'You are not authorized to update this Special Event' 
      });
    }

    // Update fields if provided
    if (name !== undefined) specialEvent.name = name.trim();
    if (type !== undefined) specialEvent.type = type.trim();
    if (time !== undefined) specialEvent.time = time.trim();
    if (location !== undefined) specialEvent.location = location.trim();
    if (description !== undefined) specialEvent.description = description.trim();
    if (capacity !== undefined) {
      const newCapacity = parseInt(capacity);
      if (newCapacity < 1) {
        return res.status(400).json({ message: 'Capacity must be at least 1' });
      }
      // Check if new capacity is less than current registrations
      const currentRegistrations = await EventRegistration.countDocuments({
        eventType: 'specialEvent',
        eventId: specialEvent._id,
        status: { $in: ['registered', 'attended'] }
      });
      if (newCapacity < currentRegistrations) {
        return res.status(400).json({ 
          message: `Cannot set capacity to ${newCapacity}: ${currentRegistrations} users are already registered` 
        });
      }
      specialEvent.capacity = newCapacity;
    }

    if (date !== undefined) {
      const eventDate = new Date(date);
      if (isNaN(eventDate.getTime())) {
        return res.status(400).json({ message: 'Invalid date format' });
      }
      specialEvent.date = eventDate;
      
      // Update status based on new date
      if (eventDate <= now) {
        specialEvent.status = 'ongoing';
      }
      if (eventDate < now) {
        specialEvent.status = 'completed';
      }
    }

    if (registrationDeadline !== undefined) {
      const deadline = new Date(registrationDeadline);
      if (isNaN(deadline.getTime())) {
        return res.status(400).json({ message: 'Invalid deadline date format' });
      }
      if (deadline >= specialEvent.date) {
        return res.status(400).json({ 
          message: 'Registration deadline must be before the event date' 
        });
      }
      if (deadline < now) {
        return res.status(400).json({ 
          message: 'Registration deadline cannot be in the past' 
        });
      }
      specialEvent.registrationDeadline = deadline;
    }

    await specialEvent.save();

    console.log(`✅ Special Event updated: ${specialEvent.name} by ${req.user.email}`);

    res.status(200).json({
      message: 'Special Event updated successfully',
      specialEvent: {
        id: specialEvent._id,
        name: specialEvent.name,
        type: specialEvent.type,
        date: specialEvent.date,
        time: specialEvent.time,
        location: specialEvent.location,
        description: specialEvent.description,
        capacity: specialEvent.capacity,
        registrationDeadline: specialEvent.registrationDeadline,
        status: specialEvent.status,
        updatedAt: specialEvent.updatedAt
      }
    });

  } catch (err) {
    console.error('Error updating special event:', err);
    res.status(500).json({ message: 'Server error during special event update' });
  }
};

// Delete a Special Event (only if no one has registered)
const deleteSpecialEvent = async (req, res) => {
  try {
    const { specialEventId } = req.params;

    const specialEvent = await SpecialEvent.findById(specialEventId);
    if (!specialEvent) {
      return res.status(404).json({ 
        message: 'Special Event not found' 
      });
    }

    // Check if anyone has registered
    const registrationCount = await EventRegistration.countDocuments({
      eventType: 'specialEvent',
      eventId: specialEvent._id
    });

    if (registrationCount > 0) {
      return res.status(400).json({ 
        message: `Cannot delete Special Event: ${registrationCount} user(s) have already registered` 
      });
    }

    // Verify the user created this event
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

    if (!createdBy || specialEvent.createdBy.toString() !== createdBy.toString()) {
      return res.status(403).json({ 
        message: 'You are not authorized to delete this Special Event' 
      });
    }

    await SpecialEvent.findByIdAndDelete(specialEventId);

    console.log(`✅ Special Event deleted: ${specialEvent.name} by ${req.user.email}`);

    res.status(200).json({
      message: 'Special Event deleted successfully'
    });

  } catch (err) {
    console.error('Error deleting special event:', err);
    res.status(500).json({ message: 'Server error during special event deletion' });
  }
};

module.exports = {
  createSpecialEvent,
  getMySpecialEvents,
  getAllSpecialEvents,
  getSpecialEventById,
  updateSpecialEvent,
  deleteSpecialEvent
};
