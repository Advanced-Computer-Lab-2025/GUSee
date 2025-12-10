const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Conference = require('../models/Conference');
const User = require('../models/User');
const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const EventRegistration = require('../models/EventRegistration');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');
const { promoteNextWaitlistMember } = require('./waitlistController');
const mongoose = require('mongoose');

// Create a new bazaar
const createBazaar = async (req, res) => {
  try {
    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    // Validate required fields
    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All fields are required: name, startDate, endDate, location, description, registrationDeadline' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the bazaar start date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Get the event office user who created this bazaar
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

    // Determine status based on dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }

    // Create new bazaar
    const bazaar = new Bazaar({
      name: name.trim(),
      startDate: start,
      endDate: end,
      location: location.trim(),
      description: description.trim(),
      registrationDeadline: deadline,
      createdBy: createdBy,
      status: status
    });

    await bazaar.save();

    // Send notifications to eligible users about the new event
    try {
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor', 'event_office'],
        'new_event',
        'New Event: Bazaar',
        `A new bazaar "${bazaar.name}" has been added. Check it out!`,
        'bazaar',
        bazaar._id
      );
    } catch (notifErr) {
      console.error('Error sending new event notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Bazaar created: ${bazaar.name} by ${req.user.email}`);

    res.status(201).json({
      message: 'Bazaar created successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        startDate: bazaar.startDate,
        endDate: bazaar.endDate,
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: bazaar.registrationDeadline,
        status: bazaar.status,
        createdAt: bazaar.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating bazaar:', err);
    res.status(500).json({ message: 'Server error during bazaar creation' });
  }
};

// Create a new trip
const createTrip = async (req, res) => {
  try {
    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline, allowedRoles } = req.body;

    // Validate required fields
    if (!name || !location || price === undefined || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All fields are required: name, location, price, startDate, endDate, description, capacity, registrationDeadline' 
      });
    }

    // Validate price
    if (price < 0) {
      return res.status(400).json({ 
        message: 'Price must be a positive number' 
      });
    }

    // Validate capacity
    if (capacity < 1) {
      return res.status(400).json({ 
        message: 'Capacity must be at least 1' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the trip start date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Get the event office user who created this trip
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

    // Determine status based on dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }

    // Validate allowedRoles if provided
    const validRoles = ['student', 'staff', 'ta', 'professor'];
    let allowedRolesArray = [];
    if (allowedRoles && Array.isArray(allowedRoles)) {
      allowedRolesArray = allowedRoles.filter(role => validRoles.includes(role));
    }

    // Create new trip
    const trip = new Trip({
      name: name.trim(),
      location: location.trim(),
      price: parseFloat(price),
      startDate: start,
      endDate: end,
      description: description.trim(),
      capacity: parseInt(capacity),
      registrationDeadline: deadline,
      createdBy: createdBy,
      status: status,
      allowedRoles: allowedRolesArray.length > 0 ? allowedRolesArray : undefined
    });

    await trip.save();

    // Send notifications to eligible users about the new event
    try {
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor', 'event_office'],
        'new_event',
        'New Event: Trip',
        `A new trip "${trip.name}" has been added. Check it out!`,
        'trip',
        trip._id
      );
    } catch (notifErr) {
      console.error('Error sending new event notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Trip created: ${trip.name} by ${req.user.email}`);

    res.status(201).json({
      message: 'Trip created successfully',
      trip: {
        id: trip._id,
        name: trip.name,
        location: trip.location,
        price: trip.price,
        startDate: trip.startDate,
        endDate: trip.endDate,
        description: trip.description,
        capacity: trip.capacity,
        registrationDeadline: trip.registrationDeadline,
        status: trip.status,
        createdAt: trip.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating trip:', err);
    res.status(500).json({ message: 'Server error during trip creation' });
  }
};

// Create a new conference
const createConference = async (req, res) => {
  try {
    const { name, startDate, endDate, description, fullAgenda, websiteLink, requiredBudget, fundingSource, extraRequiredResources } = req.body;

    // Validate required fields
    if (!name || !startDate || !endDate || !description || !fullAgenda || !websiteLink || requiredBudget === undefined || !fundingSource) {
      return res.status(400).json({ 
        message: 'All required fields must be provided: name, startDate, endDate, description, fullAgenda, websiteLink, requiredBudget, fundingSource' 
      });
    }

    // Validate funding source
    if (!['external', 'GUC'].includes(fundingSource)) {
      return res.status(400).json({ 
        message: 'Funding source must be either "external" or "GUC"' 
      });
    }

    // Validate budget
    if (requiredBudget < 0) {
      return res.status(400).json({ 
        message: 'Required budget must be a positive number' 
      });
    }

    // Validate website link format
    try {
      new URL(websiteLink);
    } catch (e) {
      return res.status(400).json({ 
        message: 'Invalid website link format. Please provide a valid URL (e.g., https://example.com)' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    // Get the event office user who created this conference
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

    // Determine status based on dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }

    // Create new conference
    const conference = new Conference({
      name: name.trim(),
      startDate: start,
      endDate: end,
      description: description.trim(),
      fullAgenda: fullAgenda.trim(),
      websiteLink: websiteLink.trim(),
      requiredBudget: parseFloat(requiredBudget),
      fundingSource: fundingSource,
      extraRequiredResources: extraRequiredResources ? extraRequiredResources.trim() : '',
      createdBy: createdBy,
      status: status
    });

    await conference.save();

    // Send notifications to eligible users about the new event
    try {
      await sendNotificationsToUsers(
        ['student', 'staff', 'ta', 'professor', 'event_office'],
        'new_event',
        'New Event: Conference',
        `A new conference "${conference.name}" has been added. Check it out!`,
        'conference',
        conference._id
      );
    } catch (notifErr) {
      console.error('Error sending new event notifications:', notifErr);
      // Don't fail the creation if notification fails
    }

    console.log(`✅ Conference created: ${conference.name} by ${req.user.email}`);

    res.status(201).json({
      message: 'Conference created successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        startDate: conference.startDate,
        endDate: conference.endDate,
        description: conference.description,
        fullAgenda: conference.fullAgenda,
        websiteLink: conference.websiteLink,
        requiredBudget: conference.requiredBudget,
        fundingSource: conference.fundingSource,
        extraRequiredResources: conference.extraRequiredResources,
        status: conference.status,
        createdAt: conference.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating conference:', err);
    res.status(500).json({ message: 'Server error during conference creation' });
  }
};

// Get all upcoming bazaars (for vendors)
const getUpcomingBazaars = async (req, res) => {
  try {
    const now = new Date();
    
    // Get all bazaars that are upcoming or ongoing (startDate >= now or currently ongoing)
    const bazaars = await Bazaar.find({
      $or: [
        { startDate: { $gte: now } }, // Upcoming
        { 
          startDate: { $lte: now },
          endDate: { $gte: now },
          status: { $in: ['upcoming', 'ongoing'] }
        } // Currently ongoing
      ],
      status: { $ne: 'cancelled' } // Exclude cancelled
    })
      .sort({ startDate: 1 })
      .lean();

    // Populate createdBy
    try {
      await Bazaar.populate(bazaars, { path: 'createdBy', select: 'firstName lastName email' });
    } catch (populateErr) {
      console.warn('Warning: Could not populate createdBy for bazaars:', populateErr.message);
    }

    // Handle cases where createdBy might be a string or ObjectId
    const formattedBazaars = bazaars.map(bazaar => {
      let createdByInfo = { email: 'Unknown', firstName: '', lastName: '' };
      if (bazaar.createdBy) {
        if (typeof bazaar.createdBy === 'object' && bazaar.createdBy.email) {
          createdByInfo = {
            email: bazaar.createdBy.email,
            firstName: bazaar.createdBy.firstName || '',
            lastName: bazaar.createdBy.lastName || ''
          };
        } else if (typeof bazaar.createdBy === 'string') {
          createdByInfo.email = bazaar.createdBy;
        }
      }

      return {
        id: bazaar._id,
        name: bazaar.name,
        startDate: bazaar.startDate,
        endDate: bazaar.endDate,
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: bazaar.registrationDeadline,
        status: bazaar.status,
        createdBy: createdByInfo,
        createdAt: bazaar.createdAt
      };
    });

    console.log(`✅ Fetched ${formattedBazaars.length} upcoming bazaars for vendor`);

    res.status(200).json({
      success: true,
      bazaars: formattedBazaars,
      total: formattedBazaars.length
    });

  } catch (err) {
    console.error('Error fetching upcoming bazaars:', err);
    res.status(500).json({ message: 'Server error fetching upcoming bazaars' });
  }
};

// Delete a bazaar (Event Office/Admin only, if no vendor applications)
const deleteBazaar = async (req, res) => {
  try {
    const { bazaarId } = req.params;

    if (!bazaarId) {
      return res.status(400).json({ message: 'Bazaar ID is required' });
    }

    // Get the bazaar
    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ message: 'Bazaar not found' });
    }

    // Check if there are any vendor applications
    const applicationCount = await VendorBazaarApplication.countDocuments({ bazaarId });
    if (applicationCount > 0) {
      return res.status(400).json({ 
        message: `Cannot delete bazaar. There are ${applicationCount} vendor application(s) for this bazaar.` 
      });
    }

    // Delete the bazaar
    await Bazaar.findByIdAndDelete(bazaarId);

    console.log(`🗑️ Bazaar deleted: ${bazaar.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Bazaar deleted successfully',
      deletedBazaar: {
        id: bazaar._id,
        name: bazaar.name
      }
    });

  } catch (err) {
    console.error('Error deleting bazaar:', err);
    res.status(500).json({ message: 'Server error during bazaar deletion' });
  }
};

// Update/edit a trip (Event Office only, only if trip start date hasn't passed)
const updateTrip = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    // Validate trip ID
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      return res.status(400).json({ message: 'Invalid trip ID format' });
    }

    // Find the trip
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    // Store old capacity to check if it increased
    const oldCapacity = trip.capacity;

    // Check if trip start date has passed
    const now = new Date();
    if (trip.startDate <= now) {
      return res.status(400).json({ 
        message: 'Cannot edit trip. The trip start date has already passed.' 
      });
    }

    // Validate required fields
    if (!name || !location || price === undefined || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All fields are required: name, location, price, startDate, endDate, description, capacity, registrationDeadline' 
      });
    }

    // Validate and parse price
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) {
      return res.status(400).json({ 
        message: 'Price must be a positive number' 
      });
    }

    // Validate and parse capacity
    const capacityNum = parseInt(capacity, 10);
    if (isNaN(capacityNum) || capacityNum < 1) {
      return res.status(400).json({ 
        message: 'Capacity must be at least 1' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the trip start date' 
      });
    }

    // Only validate deadline is not in the past if we're changing the deadline
    // Allow updating other fields (like capacity) even if current deadline is in the past
    const deadlineChanged = new Date(trip.registrationDeadline).getTime() !== deadline.getTime();
    if (deadlineChanged && deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Update trip fields
    trip.name = name.trim();
    trip.location = location.trim();
    trip.price = priceNum; // Use the parsed price from validation
    trip.startDate = start;
    trip.endDate = end;
    trip.description = description.trim();
    trip.capacity = capacityNum; // Use the parsed capacity from validation
    trip.registrationDeadline = deadline;

    // Update status based on new dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }
    trip.status = status;

    // Update updatedAt timestamp
    trip.updatedAt = Date.now();

    await trip.save();

    console.log(`✅ Trip updated: ${trip.name} by ${req.user.email}`);
    console.log(`📊 Capacity updated: ${oldCapacity} -> ${trip.capacity} (received: ${capacity}, parsed: ${capacityNum})`);

    // If capacity increased, promote waitlist members to fill new spots
    if (capacityNum > oldCapacity) {
      const capacityIncrease = capacityNum - oldCapacity;
      console.log(`🔄 Capacity increased by ${capacityIncrease}. Promoting waitlist members...`);
      
      // Get current registrations count
      const currentRegistrations = await EventRegistration.countDocuments({
        eventType: 'trip',
        eventId: tripId,
        status: { $in: ['registered', 'attended'] }
      });

      // Calculate how many spots are now available
      const availableSpots = capacityNum - currentRegistrations;
      
      if (availableSpots > 0) {
        console.log(`📋 ${availableSpots} spot(s) available. Promoting waitlist members...`);
        
        // Promote waitlist members until we fill available spots or run out of waitlist members
        let promotedCount = 0;
        for (let i = 0; i < availableSpots; i++) {
          const promoted = await promoteNextWaitlistMember('trip', tripId);
          if (promoted) {
            promotedCount++;
          } else {
            // No more waitlist members to promote
            break;
          }
        }
        
        console.log(`✅ Promoted ${promotedCount} waitlist member(s) after capacity increase`);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Trip updated successfully',
      trip: {
        id: trip._id,
        name: trip.name,
        location: trip.location,
        price: trip.price,
        startDate: trip.startDate,
        endDate: trip.endDate,
        description: trip.description,
        capacity: trip.capacity,
        registrationDeadline: trip.registrationDeadline,
        status: trip.status,
        updatedAt: trip.updatedAt
      }
    });

  } catch (err) {
    console.error('❌ Error updating trip:', err);
    console.error('❌ Error stack:', err.stack);
    console.error('❌ Request body:', req.body);
    res.status(500).json({ 
      success: false,
      message: 'Server error during trip update', 
      error: err.message,
      details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
};

// Delete a trip (Event Office/Admin only, if no registrations)
const deleteTrip = async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!tripId) {
      return res.status(400).json({ message: 'Trip ID is required' });
    }

    // Get the trip
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    // Check if there are any registrations
    const registrationCount = await EventRegistration.countDocuments({ 
      eventType: 'trip',
      eventId: tripId
    });
    if (registrationCount > 0) {
      return res.status(400).json({ 
        message: `Cannot delete trip. There are ${registrationCount} registration(s) for this trip.` 
      });
    }

    // Delete the trip
    await Trip.findByIdAndDelete(tripId);

    console.log(`🗑️ Trip deleted: ${trip.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Trip deleted successfully',
      deletedTrip: {
        id: trip._id,
        name: trip.name
      }
    });

  } catch (err) {
    console.error('Error deleting trip:', err);
    res.status(500).json({ message: 'Server error during trip deletion' });
  }
};

// Delete a conference (Event Office/Admin only, if no registrations)
const deleteConference = async (req, res) => {
  try {
    const { conferenceId } = req.params;

    if (!conferenceId) {
      return res.status(400).json({ message: 'Conference ID is required' });
    }

    // Get the conference
    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ message: 'Conference not found' });
    }

    // Ensure there are no registered users for this conference
    const registrationCount = await EventRegistration.countDocuments({
      eventType: 'conference',
      eventId: conferenceId
    });
    if (registrationCount > 0) {
      return res.status(400).json({
        message: `Cannot delete conference. There are ${registrationCount} registration(s) for this conference.`
      });
    }

    // Delete the conference
    await Conference.findByIdAndDelete(conferenceId);

    console.log(`🗑️ Conference deleted: ${conference.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Conference deleted successfully',
      deletedConference: {
        id: conference._id,
        name: conference.name
      }
    });

  } catch (err) {
    console.error('Error deleting conference:', err);
    res.status(500).json({ message: 'Server error during conference deletion' });
  }
};

// Update/edit a bazaar (Event Office only, only if bazaar hasn't started)
const updateBazaar = async (req, res) => {
  try {
    const { bazaarId } = req.params;
    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    // Validate bazaar ID
    if (!mongoose.Types.ObjectId.isValid(bazaarId)) {
      return res.status(400).json({ message: 'Invalid bazaar ID format' });
    }

    // Find the bazaar
    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ message: 'Bazaar not found' });
    }

    // Check if bazaar has started
    const now = new Date();
    if (bazaar.startDate <= now) {
      return res.status(400).json({ 
        message: 'Cannot edit bazaar. The bazaar has already started or is in the past.' 
      });
    }

    // Validate required fields
    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All fields are required: name, startDate, endDate, location, description, registrationDeadline' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the bazaar start date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Update bazaar fields
    bazaar.name = name.trim();
    bazaar.startDate = start;
    bazaar.endDate = end;
    bazaar.location = location.trim();
    bazaar.description = description.trim();
    bazaar.registrationDeadline = deadline;

    // Update status based on new dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }
    bazaar.status = status;

    // Update updatedAt timestamp
    bazaar.updatedAt = Date.now();

    await bazaar.save();

    console.log(`✅ Bazaar updated: ${bazaar.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Bazaar updated successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        startDate: bazaar.startDate,
        endDate: bazaar.endDate,
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: bazaar.registrationDeadline,
        status: bazaar.status,
        updatedAt: bazaar.updatedAt
      }
    });

  } catch (err) {
    console.error('Error updating bazaar:', err);
    res.status(500).json({ message: 'Server error during bazaar update', error: err.message });
  }
};

// Update/edit a conference (Event Office/Admin only, only if conference hasn't started)
const updateConference = async (req, res) => {
  try {
    const { conferenceId } = req.params;
    const { name, startDate, endDate, description, fullAgenda, websiteLink, requiredBudget, fundingSource, extraRequiredResources } = req.body;

    // Validate conference ID
    if (!mongoose.Types.ObjectId.isValid(conferenceId)) {
      return res.status(400).json({ message: 'Invalid conference ID format' });
    }

    // Find the conference
    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ message: 'Conference not found' });
    }

    // Check if conference has started
    const now = new Date();
    if (conference.startDate <= now) {
      return res.status(400).json({ 
        message: 'Cannot edit conference. The conference has already started or is in the past.' 
      });
    }

    // Validate required fields
    if (!name || !startDate || !endDate || !description || !fullAgenda || !websiteLink || requiredBudget === undefined || !fundingSource) {
      return res.status(400).json({ 
        message: 'All required fields must be provided: name, startDate, endDate, description, fullAgenda, websiteLink, requiredBudget, fundingSource' 
      });
    }

    // Validate funding source
    if (!['external', 'GUC'].includes(fundingSource)) {
      return res.status(400).json({ 
        message: 'Funding source must be either "external" or "GUC"' 
      });
    }

    // Validate budget
    if (requiredBudget < 0) {
      return res.status(400).json({ 
        message: 'Required budget must be a positive number' 
      });
    }

    // Validate website link format
    try {
      new URL(websiteLink);
    } catch (e) {
      return res.status(400).json({ 
        message: 'Invalid website link format. Please provide a valid URL (e.g., https://example.com)' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    // Update conference fields
    conference.name = name.trim();
    conference.startDate = start;
    conference.endDate = end;
    conference.description = description.trim();
    conference.fullAgenda = fullAgenda.trim();
    conference.websiteLink = websiteLink.trim();
    conference.requiredBudget = parseFloat(requiredBudget);
    conference.fundingSource = fundingSource;
    conference.extraRequiredResources = extraRequiredResources ? extraRequiredResources.trim() : '';

    // Update status based on new dates
    let status = 'upcoming';
    if (start <= now && end >= now) {
      status = 'ongoing';
    } else if (end < now) {
      status = 'completed';
    }
    conference.status = status;

    // Update updatedAt timestamp
    conference.updatedAt = Date.now();

    await conference.save();

    console.log(`✅ Conference updated: ${conference.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Conference updated successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        startDate: conference.startDate,
        endDate: conference.endDate,
        description: conference.description,
        fullAgenda: conference.fullAgenda,
        websiteLink: conference.websiteLink,
        requiredBudget: conference.requiredBudget,
        fundingSource: conference.fundingSource,
        extraRequiredResources: conference.extraRequiredResources,
        status: conference.status,
        updatedAt: conference.updatedAt
      }
    });

  } catch (err) {
    console.error('Error updating conference:', err);
    res.status(500).json({ message: 'Server error during conference update', error: err.message });
  }
};

module.exports = {
  createBazaar,
  createTrip,
  createConference,
  getUpcomingBazaars,
  deleteBazaar,
  deleteTrip,
  deleteConference,
  updateBazaar,
  updateTrip,
  updateConference
};

