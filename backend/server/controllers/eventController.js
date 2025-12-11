const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Conference = require('../models/Conference');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
const SpecialEvent = require('../models/SpecialEvent');
const User = require('../models/User'); // Import User model for populate

// Get all upcoming events (accessible to all authenticated users)
const getAllEvents = async (req, res) => {
  try {
    console.log('📅 [GET ALL EVENTS] Request received');
    const now = new Date();
    console.log('📅 [GET ALL EVENTS] Current date:', now);

    // Get all upcoming and ongoing events
    // Use individual try-catch for each query to handle errors gracefully
    let bazaars = [];
    let trips = [];
    let conferences = [];
    let workshops = [];
    let gymSessions = [];

    const userRole = req.user?.role;

    try {
      // Get all bazaars (past, ongoing, and upcoming) - exclude archived for all users
      const bazaarQuery = {
        archived: { $ne: true } // Exclude archived events for all users
      };
      bazaars = await Bazaar.find(bazaarQuery)
        .sort({ startDate: 1 })
        .lean();
      
      // Try to populate createdBy, but handle gracefully if it fails
      try {
        await Bazaar.populate(bazaars, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for bazaars:', populateErr.message);
      }
      
      // Handle cases where createdBy might be a string or ObjectId
      bazaars = bazaars.map(b => {
        if (!b.createdBy || typeof b.createdBy === 'string') {
          // If it's a string (ObjectId as string) or missing, try to fetch user or set default
          b.createdBy = { email: b.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return b;
      });
      
      console.log(`📅 [GET ALL EVENTS] Found ${bazaars.length} bazaars`);
    } catch (err) {
      console.error('Error fetching bazaars:', err);
      console.error('Error stack:', err.stack);
      bazaars = [];
    }

    try {
      const tripQuery = {
        archived: { $ne: true } // Exclude archived events for all users
      };
      trips = await Trip.find(tripQuery)
        .sort({ startDate: 1 })
        .lean();
      
      // Try to populate createdBy, but handle gracefully if it fails
      try {
        await Trip.populate(trips, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for trips:', populateErr.message);
      }
      
      // Handle cases where createdBy might be a string or ObjectId
      trips = trips.map(t => {
        if (!t.createdBy || typeof t.createdBy === 'string') {
          t.createdBy = { email: t.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return t;
      });
      
      console.log(`📅 [GET ALL EVENTS] Found ${trips.length} trips`);
    } catch (err) {
      console.error('Error fetching trips:', err);
      console.error('Error stack:', err.stack);
      trips = [];
    }

    try {
      const conferenceQuery = {
        archived: { $ne: true } // Exclude archived events for all users
      };
      conferences = await Conference.find(conferenceQuery)
        .sort({ startDate: 1 })
        .lean();
      
      // Try to populate createdBy, but handle gracefully if it fails
      try {
        await Conference.populate(conferences, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for conferences:', populateErr.message);
      }
      
      // Handle cases where createdBy might be a string or ObjectId
      conferences = conferences.map(c => {
        if (!c.createdBy || typeof c.createdBy === 'string') {
          c.createdBy = { email: c.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return c;
      });
      
      console.log(`📅 [GET ALL EVENTS] Found ${conferences.length} conferences`);
    } catch (err) {
      console.error('Error fetching conferences:', err);
      console.error('Error stack:', err.stack);
      conferences = [];
    }

    try {
      // Get the current user's role from the request (if available)
      // requireAuth middleware should set req.user
      console.log('📅 [GET ALL EVENTS] User role:', userRole);
      console.log('📅 [GET ALL EVENTS] req.user:', req.user);
      
      // First, let's check what workshops exist in the database (for debugging)
      const allWorkshopsCount = await Workshop.countDocuments({});
      console.log(`📅 [GET ALL EVENTS] Total workshops in database: ${allWorkshopsCount}`);
      
      // Get status distribution for debugging
      const statusCounts = await Workshop.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      console.log('📅 [GET ALL EVENTS] Workshop status distribution:', statusCounts);
      
      // For Event Office and Admin: show all workshops except archived and rejected
      // For other users (student, staff, TA, professor): only show approved/upcoming/ongoing/completed workshops
      let workshopQuery = {};
      if (userRole === 'event_office') {
        // Event Office can see all workshops except rejected and archived
        workshopQuery = { 
          archived: { $ne: true },
          status: { $ne: 'rejected' }
        };
        console.log('📅 [GET ALL EVENTS] Event Office: showing all non-archived workshops except rejected');
      } else if (userRole === 'admin') {
        workshopQuery = { 
          archived: { $ne: true },
          status: { $ne: 'rejected' }
        };
        console.log('📅 [GET ALL EVENTS] Admin: showing all non-archived workshops except rejected');
      } else {
        // Regular users can only see approved workshops and those with active statuses
        workshopQuery = { 
          archived: { $ne: true },
          status: { $in: ['approved', 'upcoming', 'ongoing', 'completed'] }
        };
        console.log('📅 [GET ALL EVENTS] Regular user: showing only approved/upcoming/ongoing/completed workshops');
      }
      
      console.log('📅 [GET ALL EVENTS] Workshop query:', JSON.stringify(workshopQuery));
      
      // First, get workshops without populate to avoid errors with invalid createdBy values
      workshops = await Workshop.find(workshopQuery)
        .sort({ startDate: 1 })
        .lean();
      
      console.log(`📅 [GET ALL EVENTS] Found ${workshops.length} workshops with query:`, JSON.stringify(workshopQuery));
      
      // Now manually populate createdBy, handling invalid values gracefully
      workshops = await Promise.all(workshops.map(async (w) => {
        // Check if createdBy is a valid ObjectId string (24 hex characters)
        if (w.createdBy) {
          const createdById = w.createdBy.toString();
          
          // Check if it's a valid ObjectId format
          if (createdById && createdById.length === 24 && /^[0-9a-fA-F]{24}$/.test(createdById)) {
            // Valid ObjectId, try to fetch the user
            try {
              const user = await User.findById(createdById).select('firstName lastName email').lean();
              if (user && user.email) {
                w.createdBy = user;
              } else {
                w.createdBy = { email: 'Unknown', firstName: '', lastName: '' };
              }
            } catch (err) {
              console.warn(`Could not fetch user for workshop ${w._id} createdBy:`, err.message);
              w.createdBy = { email: 'Unknown', firstName: '', lastName: '' };
            }
          } else {
            // Invalid ObjectId (like "professor-system" or "event-office-placeholder")
            // Set to a default value
            console.warn(`Workshop ${w._id} has invalid createdBy value: ${createdById}`);
            w.createdBy = { email: createdById || 'Unknown', firstName: '', lastName: '' };
          }
        } else {
          // No createdBy field
          w.createdBy = { email: 'Unknown', firstName: '', lastName: '' };
        }
        return w;
      }));
      
      console.log(`📅 [GET ALL EVENTS] Found ${workshops.length} workshops`);
    } catch (err) {
      console.error('Error fetching workshops:', err);
      console.error('Error stack:', err.stack);
      workshops = [];
    }

    try {
      const gymQuery = {
        status: { $ne: 'cancelled' },
        archived: { $ne: true } // Exclude archived events for all users
      };
      // Get all gym sessions (past, ongoing, and upcoming)
      gymSessions = await GymSession.find(gymQuery)
        .sort({ date: 1, time: 1 })
        .lean();
      
      if (!Array.isArray(gymSessions)) {
        console.warn('Warning: gymSessions is not an array, defaulting to empty array');
        gymSessions = [];
      }
      
      // Try to populate createdBy, but handle gracefully if it fails
      if (gymSessions.length > 0) {
        try {
          await GymSession.populate(gymSessions, { path: 'createdBy', select: 'firstName lastName email' });
        } catch (populateErr) {
          console.warn('Warning: Could not populate createdBy for gym sessions:', populateErr.message);
        }
        
        // Handle cases where createdBy might be a string or ObjectId
        gymSessions = gymSessions.map(gs => {
          if (!gs) return null; // Skip null entries
          if (!gs.createdBy || typeof gs.createdBy === 'string') {
            gs.createdBy = { email: gs.createdBy || 'Unknown', firstName: '', lastName: '' };
          }
          return gs;
        }).filter(gs => gs !== null); // Remove null entries
      }
      
      console.log(`📅 [GET ALL EVENTS] Found ${gymSessions.length} gym sessions`);
    } catch (err) {
      console.error('Error fetching gym sessions:', err);
      console.error('Error stack:', err.stack);
      gymSessions = [];
    }

    try {
      const now = new Date();
      const specialEventQuery = {
        status: { $in: ['upcoming', 'ongoing'] },
        registrationDeadline: { $gte: now }
      };
      // Get all special events that are upcoming/ongoing and registration deadline hasn't passed
      specialEvents = await SpecialEvent.find(specialEventQuery)
        .sort({ date: 1 })
        .lean();
      
      // Try to populate createdBy, but handle gracefully if it fails
      try {
        await SpecialEvent.populate(specialEvents, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for special events:', populateErr.message);
      }
      
      // Handle cases where createdBy might be a string or ObjectId
      specialEvents = specialEvents.map(se => {
        if (!se.createdBy || typeof se.createdBy === 'string') {
          se.createdBy = { email: se.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return se;
      });
      
      console.log(`📅 [GET ALL EVENTS] Found ${specialEvents.length} special events`);
    } catch (err) {
      console.error('Error fetching special events:', err);
      console.error('Error stack:', err.stack);
      specialEvents = [];
    }

    // Format events with type information
    const formattedEvents = [
      ...bazaars.map(bazaar => ({
        id: bazaar._id,
        type: 'bazaar',
        name: bazaar.name,
        startDate: bazaar.startDate,
        endDate: bazaar.endDate,
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: bazaar.registrationDeadline,
        status: bazaar.status,
        createdBy: bazaar.createdBy,
        createdAt: bazaar.createdAt,
        archived: !!bazaar.archived,
        archivedAt: bazaar.archivedAt || null,
        // Vendor/booth information will be added if available
        vendors: [] // Placeholder - will be populated if vendor/booth model exists
      })),
      ...trips.map(trip => ({
        id: trip._id,
        type: 'trip',
        name: trip.name,
        startDate: trip.startDate,
        endDate: trip.endDate,
        location: trip.location,
        description: trip.description,
        price: trip.price,
        capacity: trip.capacity,
        registeredCount: trip.registeredCount || 0,
        registrationDeadline: trip.registrationDeadline,
        status: trip.status,
        createdBy: trip.createdBy,
        createdAt: trip.createdAt,
        archived: !!trip.archived,
        archivedAt: trip.archivedAt || null
      })),
      ...conferences.map(conference => ({
        id: conference._id,
        type: 'conference',
        name: conference.name,
        startDate: conference.startDate,
        endDate: conference.endDate,
        description: conference.description,
        fullAgenda: conference.fullAgenda || conference.agenda || '', // Handle both field names
        websiteLink: conference.websiteLink || '',
        requiredBudget: conference.requiredBudget,
        fundingSource: conference.fundingSource,
        extraRequiredResources: conference.extraRequiredResources || conference.extraResources || '',
        location: conference.location || '', // Some conferences might have location
        status: conference.status,
        createdBy: conference.createdBy,
        createdAt: conference.createdAt,
        archived: !!conference.archived,
        archivedAt: conference.archivedAt || null
      })),
      ...workshops.map(workshop => ({
        id: workshop._id,
        type: 'workshop',
        name: workshop.name,
        startDate: workshop.startDate,
        endDate: workshop.endDate,
        location: workshop.location,
        description: workshop.description,
        fullAgenda: workshop.fullAgenda || workshop.agenda || '', // Handle both field names
        facultyResponsible: workshop.facultyResponsible || workshop.faculty || '',
        participatingProfessors: workshop.participatingProfessors || workshop.professors || [],
        requiredBudget: workshop.requiredBudget,
        fundingSource: workshop.fundingSource,
        capacity: workshop.capacity,
        registeredCount: workshop.registeredCount || 0,
        registrationDeadline: workshop.registrationDeadline,
        status: workshop.status,
        createdBy: workshop.createdBy,
        createdAt: workshop.createdAt,
        archived: !!workshop.archived,
        archivedAt: workshop.archivedAt || null
      })),
      ...(gymSessions || []).map(gymSession => {
        try {
          // Combine date and time to create startDate and endDate
          const sessionDate = new Date(gymSession.date);
          
          // Validate date
          if (isNaN(sessionDate.getTime())) {
            console.warn(`Invalid date for gym session ${gymSession._id}:`, gymSession.date);
            return null; // Skip invalid sessions
          }

          // Parse time safely
          let hours = 0;
          let minutes = 0;
          if (gymSession.time && typeof gymSession.time === 'string') {
            const timeParts = gymSession.time.split(':');
            if (timeParts.length >= 2) {
              hours = parseInt(timeParts[0], 10) || 0;
              minutes = parseInt(timeParts[1], 10) || 0;
            }
          }
          
          sessionDate.setHours(hours, minutes, 0, 0);
          
          const endDate = new Date(sessionDate);
          endDate.setMinutes(endDate.getMinutes() + (gymSession.duration || 0));

          // Format session type name
          const sessionTypeName = gymSession.type 
            ? gymSession.type.charAt(0).toUpperCase() + gymSession.type.slice(1)
            : 'Gym';

          return {
            id: gymSession._id,
            type: 'gymSession',
            name: `${sessionTypeName} Session`,
            startDate: sessionDate,
            endDate: endDate,
            location: 'GUC Gym', // Default location for gym sessions
            description: `${sessionTypeName} session - ${gymSession.duration || 0} minutes`,
            date: gymSession.date,
            time: gymSession.time || '',
            duration: gymSession.duration || 0,
            sessionType: gymSession.type || '',
            maxParticipants: gymSession.maxParticipants || 0,
            registeredCount: gymSession.registeredCount || 0,
            status: gymSession.status || 'upcoming',
            createdBy: gymSession.createdBy,
            createdAt: gymSession.createdAt,
            archived: !!gymSession.archived,
            archivedAt: gymSession.archivedAt || null
          };
        } catch (err) {
          console.error(`Error formatting gym session ${gymSession._id}:`, err);
          return null; // Skip this session if there's an error
        }
      }).filter(session => session !== null), // Remove any null entries
      ...specialEvents.map(specialEvent => {
        try {
          // Combine date and time to create startDate
          const eventDate = new Date(specialEvent.date);
          
          // Validate date
          if (isNaN(eventDate.getTime())) {
            console.warn(`Invalid date for special event ${specialEvent._id}:`, specialEvent.date);
            return null; // Skip invalid events
          }

          // Parse time safely
          let hours = 0;
          let minutes = 0;
          if (specialEvent.time && typeof specialEvent.time === 'string') {
            const timeParts = specialEvent.time.split(':');
            if (timeParts.length >= 2) {
              hours = parseInt(timeParts[0], 10) || 0;
              minutes = parseInt(timeParts[1], 10) || 0;
            }
          }
          
          eventDate.setHours(hours, minutes, 0, 0);
          
          // Assume 2 hours duration for special events
          const endDate = new Date(eventDate);
          endDate.setHours(endDate.getHours() + 2);

          return {
            id: specialEvent._id,
            type: 'specialEvent',
            name: specialEvent.name,
            eventType: specialEvent.type,
            startDate: eventDate,
            endDate: endDate,
            date: specialEvent.date,
            time: specialEvent.time || '',
            location: specialEvent.location,
            description: specialEvent.description,
            capacity: specialEvent.capacity,
            registeredCount: specialEvent.registeredCount || 0,
            registrationDeadline: specialEvent.registrationDeadline,
            status: specialEvent.status || 'upcoming',
            createdBy: specialEvent.createdBy,
            createdAt: specialEvent.createdAt
          };
        } catch (err) {
          console.error(`Error formatting special event ${specialEvent._id}:`, err);
          return null; // Skip this event if there's an error
        }
      }).filter(event => event !== null) // Remove any null entries
    ];

    // Sort all events by start date (handle invalid dates gracefully)
    formattedEvents.sort((a, b) => {
      try {
        const dateA = new Date(a.startDate);
        const dateB = new Date(b.startDate);
        if (isNaN(dateA.getTime())) return 1; // Invalid dates go to end
        if (isNaN(dateB.getTime())) return -1;
        return dateA - dateB;
      } catch (err) {
        console.warn('Error sorting events:', err);
        return 0; // Keep original order if sorting fails
      }
    });

    console.log('📅 [GET ALL EVENTS] Success:', {
      total: formattedEvents.length,
      bazaars: bazaars.length,
      trips: trips.length,
      conferences: conferences.length,
      workshops: workshops.length,
      gymSessions: gymSessions.length
    });

    res.status(200).json({
      success: true,
      events: formattedEvents,
      total: formattedEvents.length,
      counts: {
        bazaars: bazaars.length,
        trips: trips.length,
        conferences: conferences.length,
        workshops: workshops.length,
        gymSessions: gymSessions.length
      }
    });

  } catch (err) {
    console.error('Error fetching events:', err);
    console.error('Error stack:', err.stack);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching events',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Get all archived events (Event Office only)
const getArchivedEvents = async (req, res) => {
  try {
    console.log('📦 [GET ARCHIVED EVENTS] Request received');
    
    // Get all archived events
    let bazaars = [];
    let trips = [];
    let conferences = [];
    let workshops = [];
    let gymSessions = [];

    try {
      bazaars = await Bazaar.find({ archived: true })
        .sort({ archivedAt: -1 }) // Most recently archived first
        .lean();
      
      try {
        await Bazaar.populate(bazaars, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for bazaars:', populateErr.message);
      }
      
      bazaars = bazaars.map(b => {
        if (!b.createdBy || typeof b.createdBy === 'string') {
          b.createdBy = { email: b.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return b;
      });
      
      console.log(`📦 [GET ARCHIVED EVENTS] Found ${bazaars.length} archived bazaars`);
    } catch (err) {
      console.error('Error fetching archived bazaars:', err);
      bazaars = [];
    }

    try {
      trips = await Trip.find({ archived: true })
        .sort({ archivedAt: -1 })
        .lean();
      
      try {
        await Trip.populate(trips, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for trips:', populateErr.message);
      }
      
      trips = trips.map(t => {
        if (!t.createdBy || typeof t.createdBy === 'string') {
          t.createdBy = { email: t.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return t;
      });
      
      console.log(`📦 [GET ARCHIVED EVENTS] Found ${trips.length} archived trips`);
    } catch (err) {
      console.error('Error fetching archived trips:', err);
      trips = [];
    }

    try {
      conferences = await Conference.find({ archived: true })
        .sort({ archivedAt: -1 })
        .lean();
      
      try {
        await Conference.populate(conferences, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for conferences:', populateErr.message);
      }
      
      conferences = conferences.map(c => {
        if (!c.createdBy || typeof c.createdBy === 'string') {
          c.createdBy = { email: c.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return c;
      });
      
      console.log(`📦 [GET ARCHIVED EVENTS] Found ${conferences.length} archived conferences`);
    } catch (err) {
      console.error('Error fetching archived conferences:', err);
      conferences = [];
    }

    try {
      workshops = await Workshop.find({ archived: true })
        .sort({ archivedAt: -1 })
        .lean();
      
      try {
        await Workshop.populate(workshops, { path: 'createdBy', select: 'firstName lastName email' });
      } catch (populateErr) {
        console.warn('Warning: Could not populate createdBy for workshops:', populateErr.message);
      }
      
      workshops = workshops.map(w => {
        if (!w.createdBy || typeof w.createdBy === 'string') {
          w.createdBy = { email: w.createdBy || 'Unknown', firstName: '', lastName: '' };
        }
        return w;
      });
      
      console.log(`📦 [GET ARCHIVED EVENTS] Found ${workshops.length} archived workshops`);
    } catch (err) {
      console.error('Error fetching archived workshops:', err);
      workshops = [];
    }

    try {
      gymSessions = await GymSession.find({ archived: true })
        .sort({ archivedAt: -1 })
        .lean();
      
      if (!Array.isArray(gymSessions)) {
        gymSessions = [];
      }
      
      if (gymSessions.length > 0) {
        try {
          await GymSession.populate(gymSessions, { path: 'createdBy', select: 'firstName lastName email' });
        } catch (populateErr) {
          console.warn('Warning: Could not populate createdBy for gym sessions:', populateErr.message);
        }
        
        gymSessions = gymSessions.map(gs => {
          if (!gs) return null;
          if (!gs.createdBy || typeof gs.createdBy === 'string') {
            gs.createdBy = { email: gs.createdBy || 'Unknown', firstName: '', lastName: '' };
          }
          return gs;
        }).filter(gs => gs !== null);
      }
      
      console.log(`📦 [GET ARCHIVED EVENTS] Found ${gymSessions.length} archived gym sessions`);
    } catch (err) {
      console.error('Error fetching archived gym sessions:', err);
      gymSessions = [];
    }

    // Format events with type information (similar to getAllEvents)
    const formattedEvents = [];

    bazaars.forEach(bazaar => {
      formattedEvents.push({
        id: bazaar._id.toString(),
        type: 'bazaar',
        name: bazaar.name,
        startDate: bazaar.startDate,
        endDate: bazaar.endDate,
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: bazaar.registrationDeadline,
        status: bazaar.status,
        archived: bazaar.archived,
        archivedAt: bazaar.archivedAt,
        createdBy: bazaar.createdBy,
        createdAt: bazaar.createdAt
      });
    });

    trips.forEach(trip => {
      formattedEvents.push({
        id: trip._id.toString(),
        type: 'trip',
        name: trip.name,
        location: trip.location,
        startDate: trip.startDate,
        endDate: trip.endDate,
        description: trip.description,
        price: trip.price,
        capacity: trip.capacity,
        registeredCount: trip.registeredCount,
        registrationDeadline: trip.registrationDeadline,
        status: trip.status,
        archived: trip.archived,
        archivedAt: trip.archivedAt,
        createdBy: trip.createdBy,
        createdAt: trip.createdAt
      });
    });

    conferences.forEach(conference => {
      formattedEvents.push({
        id: conference._id.toString(),
        type: 'conference',
        name: conference.name,
        startDate: conference.startDate,
        endDate: conference.endDate,
        description: conference.description,
        fullAgenda: conference.fullAgenda,
        websiteLink: conference.websiteLink,
        status: conference.status,
        archived: conference.archived,
        archivedAt: conference.archivedAt,
        createdBy: conference.createdBy,
        createdAt: conference.createdAt
      });
    });

    workshops.forEach(workshop => {
      formattedEvents.push({
        id: workshop._id.toString(),
        type: 'workshop',
        name: workshop.name,
        location: workshop.location,
        startDate: workshop.startDate,
        endDate: workshop.endDate,
        description: workshop.description,
        fullAgenda: workshop.fullAgenda,
        facultyResponsible: workshop.facultyResponsible,
        participatingProfessors: workshop.participatingProfessors,
        price: workshop.price,
        requiredBudget: workshop.requiredBudget,
        fundingSource: workshop.fundingSource,
        capacity: workshop.capacity,
        registeredCount: workshop.registeredCount,
        registrationDeadline: workshop.registrationDeadline,
        status: workshop.status,
        archived: workshop.archived,
        archivedAt: workshop.archivedAt,
        createdBy: workshop.createdBy,
        createdAt: workshop.createdAt
      });
    });

    gymSessions.forEach(session => {
      formattedEvents.push({
        id: session._id.toString(),
        type: 'gymSession',
        date: session.date,
        time: session.time,
        duration: session.duration,
        type: session.type,
        maxParticipants: session.maxParticipants,
        registeredCount: session.registeredCount,
        status: session.status,
        archived: session.archived,
        archivedAt: session.archivedAt,
        createdBy: session.createdBy,
        createdAt: session.createdAt
      });
    });

    console.log('📦 [GET ARCHIVED EVENTS] Success:', {
      total: formattedEvents.length,
      bazaars: bazaars.length,
      trips: trips.length,
      conferences: conferences.length,
      workshops: workshops.length,
      gymSessions: gymSessions.length
    });

    res.status(200).json({
      success: true,
      events: formattedEvents,
      total: formattedEvents.length,
      counts: {
        bazaars: bazaars.length,
        trips: trips.length,
        conferences: conferences.length,
        workshops: workshops.length,
        gymSessions: gymSessions.length
      }
    });

  } catch (err) {
    console.error('Error fetching archived events:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching archived events',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

module.exports = {
  getAllEvents,
  getArchivedEvents
};

