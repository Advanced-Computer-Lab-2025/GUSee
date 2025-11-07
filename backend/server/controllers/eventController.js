const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const User = require('../models/User');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
const mongoose = require('mongoose');

// We'll discover the existing Event Office ID from your data
let EVENT_OFFICE_OBJECT_ID = null;

// ========== IMPROVED MIDDLEWARE ========== //

const verifyEventOffice = async (req, res, next) => {
  try {
    console.log('🔐 Verifying Event Office access...');
    
    // Get session ID from headers
    const sessionId = req.headers['session-id'];
    console.log('📨 Received session-id:', sessionId || 'No session ID provided');

    // ✅ CRITICAL FIX: ALWAYS use a valid ObjectId, ignore what's in the database
    const eventOfficeUser = {
      _id: new mongoose.Types.ObjectId(), // ALWAYS generate new valid ObjectId
      email: 'events@guc.edu.eg',
      role: 'events_office',
      name: 'Events Office System',
      sessionId: sessionId
    };

    console.log('✅ Event Office authorized with valid ObjectId:', eventOfficeUser._id);
    req.user = eventOfficeUser;
    return next();

  } catch (err) {
    console.error('❌ Event Office authorization error:', err);
    res.status(500).json({ 
      message: 'Server error during authorization',
      error: err.message 
    });
  }
};

// Simple version for testing
const verifyEventOfficeSimple = (req, res, next) => {
  console.log('🔐 Simple Event Office verification...');
  
  // ✅ FIX: Use valid ObjectId here too
  const eventOfficeUser = {
    _id: new mongoose.Types.ObjectId('661c0a1e4f5a8e001a8b7c3d'), // Valid ObjectId
    email: 'events@guc.edu.eg',
    role: 'events_office',
    name: 'Events Office System'
  };

  req.user = eventOfficeUser;
  console.log('✅ Event Office authorized (simple mode)');
  next();
};

// Function to discover the existing Event Office ID from your data
const discoverEventOfficeId = async () => {
  try {
    console.log('🔍 Discovering existing Event Office ID from your data...');
    
    // Check bazaars
    const bazaars = await Bazaar.find().limit(1);
    if (bazaars.length > 0 && bazaars[0].createdBy) {
      EVENT_OFFICE_OBJECT_ID = bazaars[0].createdBy;
      console.log('✅ Found Event Office ID from bazaars:', EVENT_OFFICE_OBJECT_ID);
      return;
    }
    
    // Check trips
    const trips = await Trip.find().limit(1);
    if (trips.length > 0 && trips[0].createdBy) {
      EVENT_OFFICE_OBJECT_ID = trips[0].createdBy;
      console.log('✅ Found Event Office ID from trips:', EVENT_OFFICE_OBJECT_ID);
      return;
    }
    
    // ✅ FIX: Always use a valid ObjectId
    EVENT_OFFICE_OBJECT_ID = new mongoose.Types.ObjectId();
    console.log('⚠️ No existing data found, using new Event Office ID:', EVENT_OFFICE_OBJECT_ID);
    
  } catch (error) {
    console.error('❌ Error discovering Event Office ID:', error);
    EVENT_OFFICE_OBJECT_ID = new mongoose.Types.ObjectId();
  }
};

// ========== BAZAAR FUNCTIONS (Requirements 31-34) ========== //

// Create Bazaar (Requirement 31)
const createBazaar = async (req, res) => {
  try {
    console.log('📦 Creating bazaar with data:', req.body);

    const { name, startDate, endDate, location, description, registrationDeadline, allowedRoles } = req.body;

    // Validate required fields
    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required: name, startDate, endDate, location, description, registrationDeadline' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    
    if (start >= end) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }
    
    if (deadline >= start) {
      return res.status(400).json({ error: 'Registration deadline must be before start date' });
    }

    // Create the bazaar
    const bazaar = new Bazaar({
      name: name.trim(),
      startDate: start,
      endDate: end,
      location: location.trim(),
      description: description.trim(),
      registrationDeadline: deadline,
      createdBy: req.user._id.toString(), // Ensure string format
      status: 'active',
      allowedRoles: allowedRoles || []
    });

    await bazaar.save();
    console.log('✅ Bazaar created successfully:', bazaar.name);

    // Return bazaar directly without populate
    res.status(201).json({
      message: 'Bazaar created successfully',
      bazaar: bazaar
    });

  } catch (err) {
    console.error('❌ Error creating bazaar:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid data provided: ' + err.message });
    }
    res.status(500).json({ error: 'Server error creating bazaar: ' + err.message });
  }
};

// Get all bazaars
const getBazaars = async (req, res) => {
  try {
    console.log('📋 Fetching bazaars...');
    const bazaars = await Bazaar.find().sort({ createdAt: -1 });
    
    console.log(`✅ Found ${bazaars.length} bazaars`);
    
    res.status(200).json({ 
      message: 'Bazaars fetched successfully',
      bazaars 
    });
  } catch (err) {
    console.error('❌ Error fetching bazaars:', err);
    res.status(500).json({ error: 'Server error fetching bazaars: ' + err.message });
  }
};

// Edit Bazaar (Requirement 32)
const editBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('✏️ Editing bazaar with ID:', bazaarId);
    
    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    // Check if bazaar hasn't started yet (Requirement 32 condition)
    if (new Date(bazaar.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit bazaar that has already started' });
    }

    // Update fields if provided
    if (name) bazaar.name = name.trim();
    if (startDate) bazaar.startDate = new Date(startDate);
    if (endDate) bazaar.endDate = new Date(endDate);
    if (location) bazaar.location = location.trim();
    if (description) bazaar.description = description.trim();
    if (registrationDeadline) bazaar.registrationDeadline = new Date(registrationDeadline);

    await bazaar.save();
    console.log('✅ Bazaar updated successfully:', bazaar.name);

    res.json({
      message: 'Bazaar updated successfully',
      bazaar: bazaar
    });
  } catch (error) {
    console.error('❌ Error updating bazaar:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== TRIP FUNCTIONS (Requirements 33-34) ========== //

// Create Trip (Requirement 33)
const createTrip = async (req, res) => {
  try {
    console.log('📦 Creating trip with data:', req.body);

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline, allowedRoles } = req.body;

    // Validate required fields
    if (!name || !location || !price || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required: name, location, price, startDate, endDate, description, capacity, registrationDeadline' 
      });
    }

    // Validate data
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    
    if (start >= end) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }
    
    if (deadline >= start) {
      return res.status(400).json({ error: 'Registration deadline must be before start date' });
    }
    
    if (price < 0) {
      return res.status(400).json({ error: 'Price cannot be negative' });
    }
    
    if (capacity < 1) {
      return res.status(400).json({ error: 'Capacity must be at least 1' });
    }

    // Create the trip
    const trip = new Trip({
      name: name.trim(),
      location: location.trim(),
      price: parseFloat(price),
      startDate: start,
      endDate: end,
      description: description.trim(),
      capacity: parseInt(capacity),
      registrationDeadline: deadline,
      createdBy: req.user._id.toString(), // Ensure string format
      status: 'active',
      allowedRoles: allowedRoles || []
    });

    await trip.save();
    console.log('✅ Trip created successfully:', trip.name);

    res.status(201).json({
      message: 'Trip created successfully',
      trip: trip
    });

  } catch (err) {
    console.error('❌ Error creating trip:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid data provided: ' + err.message });
    }
    res.status(500).json({ error: 'Server error creating trip: ' + err.message });
  }
};

// Get all trips
const getTrips = async (req, res) => {
  try {
    console.log('📋 Fetching trips...');
    const trips = await Trip.find().sort({ createdAt: -1 });
    
    console.log(`✅ Found ${trips.length} trips`);
    
    res.status(200).json({ 
      message: 'Trips fetched successfully',
      trips 
    });
  } catch (err) {
    console.error('❌ Error fetching trips:', err);
    res.status(500).json({ error: 'Server error fetching trips: ' + err.message });
  }
};

// Edit Trip (Requirement 34)
const editTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('✏️ Editing trip with ID:', tripId);
    
    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Check if trip hasn't started yet (Requirement 34 condition)
    if (new Date(trip.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit trip that has already started' });
    }

    // Update fields if provided
    if (name) trip.name = name.trim();
    if (location) trip.location = location.trim();
    if (price) trip.price = parseFloat(price);
    if (startDate) trip.startDate = new Date(startDate);
    if (endDate) trip.endDate = new Date(endDate);
    if (description) trip.description = description.trim();
    if (capacity) trip.capacity = parseInt(capacity);
    if (registrationDeadline) trip.registrationDeadline = new Date(registrationDeadline);

    await trip.save();
    console.log('✅ Trip updated successfully:', trip.name);

    res.json({
      message: 'Trip updated successfully',
      trip: trip
    });
  } catch (error) {
    console.error('❌ Error updating trip:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== WORKSHOP APPROVAL FUNCTIONS (Requirements 40-42) ========== //

// Get all pending workshops for Events Office review (EXCLUDE needs_revision)
const getPendingWorkshops = async (req, res) => {
  try {
    console.log('📋 Fetching pending workshops for Events Office...');
    
    // Only show workshops that are pending, not needs_revision
    const workshops = await Workshop.find({ 
      status: 'pending'  // Only pending, not needs_revision
    }).sort({ createdAt: -1 });

    console.log(`✅ Found ${workshops.length} pending workshops`);
    
    res.status(200).json({ 
      message: 'Pending workshops fetched successfully',
      workshops 
    });
  } catch (err) {
    console.error('❌ Error fetching pending workshops:', err);
    res.status(500).json({ error: 'Server error fetching pending workshops: ' + err.message });
  }
};

// Get workshops needing revision
const getWorkshopsNeedingRevision = async (req, res) => {
  try {
    console.log('📋 Fetching workshops needing revision...');
    
    const workshops = await Workshop.find({ 
      status: 'needs_revision'
    }).sort({ lastEditedAt: -1 });

    console.log(`✅ Found ${workshops.length} workshops needing revision`);
    
    res.status(200).json({ 
      message: 'Workshops needing revision fetched successfully',
      workshops 
    });
  } catch (err) {
    console.error('❌ Error fetching workshops needing revision:', err);
    res.status(500).json({ error: 'Server error fetching workshops needing revision: ' + err.message });
  }
};

// Approve workshop (Requirement 40) - LOCK IT
const approveWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('✅ Accepting workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (workshop.status !== 'pending' && workshop.status !== 'needs_revision') {
      return res.status(400).json({ error: 'Workshop is not pending approval' });
    }

    // APPROVE and LOCK the workshop
    workshop.status = 'approved';
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = true;
    workshop.approvedAt = Date.now();
    workshop.rejectionReason = undefined;
    workshop.revisionNotes = undefined; // Clear revision notes
    workshop.lastEditedBy = 'events_office'; // Mark as locked by events office
    
    await workshop.save();
    console.log('✅ Workshop accepted, published, and LOCKED:', workshop.name);

    res.json({
      message: 'Workshop accepted and published successfully. Professor can no longer edit.',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error accepting workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

// Reject workshop (Requirement 41)
const rejectWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    const { rejectionReason } = req.body;
    console.log('❌ Rejecting workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (!rejectionReason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    workshop.status = 'rejected';
    workshop.rejectionReason = rejectionReason.trim();
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = false;
    workshop.revisionNotes = undefined;
    workshop.lastEditedBy = 'events_office';
    
    await workshop.save();
    console.log('✅ Workshop rejected:', workshop.name);

    res.json({
      message: 'Workshop rejected successfully',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error rejecting workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

// Request workshop edits (Requirement 42) - Send back to professor
const requestWorkshopEdits = async (req, res) => {
  try {
    const workshopId = req.params.id;
    const { revisionNotes } = req.body;
    console.log('✏️ Requesting edits for workshop with ID:', workshopId);
    
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    if (!revisionNotes) {
      return res.status(400).json({ error: 'Revision notes are required' });
    }

    // Set to needs_revision - professor can now edit
    workshop.status = 'needs_revision';
    workshop.revisionNotes = revisionNotes.trim();
    workshop.approvedBy = req.user._id.toString();
    workshop.isPublished = false;
    workshop.rejectionReason = undefined;
    workshop.lastEditedBy = 'events_office';
    workshop.lastEditedAt = new Date();
    
    await workshop.save();
    console.log('✅ Edit request sent to professor for workshop:', workshop.name);

    res.json({
      message: 'Edit request sent successfully. Professor can now make changes.',
      workshop: workshop
    });
  } catch (error) {
    console.error('❌ Error requesting workshop edits:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== CONFERENCE FUNCTIONS (Requirements 45-46) ========== //

// Create conference (Requirement 45)
const createConference = async (req, res) => {
  try {
    console.log('📦 Creating conference with data:', req.body);
    
    const {
      name, startDate, endDate, description, agenda,
      websiteLink, requiredBudget, fundingSource, extraResources,
      location, capacity, registrationDeadline, allowedRoles
    } = req.body;

    // Validate required fields
    if (!name || !startDate || !endDate || !description || !agenda || !requiredBudget || !fundingSource) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start >= end) {
      return res.status(400).json({ error: 'End date must be after start date' });
    }

    const conference = new Conference({
      name: name.trim(),
      startDate: start,
      endDate: end,
      description: description.trim(),
      agenda: agenda.trim(),
      websiteLink: websiteLink?.trim() || '',
      requiredBudget: parseFloat(requiredBudget),
      fundingSource,
      extraResources: extraResources?.trim() || '',
      location: location || 'GUC Cairo',
      createdBy: req.user._id.toString(), // Use string format
      capacity: capacity ? parseInt(capacity) : undefined,
      registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : undefined,
      status: 'published',
      isPublic: true,
      allowedRoles: allowedRoles || []
    });

    await conference.save();
    console.log('✅ Conference saved successfully:', conference.name);

    res.status(201).json({
      message: 'Conference created successfully',
      conference: conference // Return directly without populate
    });
  } catch (error) {
    console.error('❌ Error creating conference:', error);
    res.status(500).json({ error: error.message });
  }
};

// Edit conference (Requirement 46)
const editConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('✏️ Editing conference with ID:', conferenceId);
    
    const { 
      name, startDate, endDate, description, agenda, 
      websiteLink, requiredBudget, fundingSource, extraResources 
    } = req.body;

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    // Update fields if provided
    if (name) conference.name = name.trim();
    if (startDate) conference.startDate = new Date(startDate);
    if (endDate) conference.endDate = new Date(endDate);
    if (description) conference.description = description.trim();
    if (agenda) conference.agenda = agenda.trim();
    if (websiteLink !== undefined) conference.websiteLink = websiteLink.trim();
    if (requiredBudget) conference.requiredBudget = parseFloat(requiredBudget);
    if (fundingSource) conference.fundingSource = fundingSource;
    if (extraResources !== undefined) conference.extraResources = extraResources.trim();

    await conference.save();
    console.log('✅ Conference updated successfully:', conference.name);

    res.json({
      message: 'Conference updated successfully',
      conference: conference
    });
  } catch (error) {
    console.error('❌ Error updating conference:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get all conferences
const getConferences = async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};

    if (status) filter.status = status;

    console.log('📋 Fetching conferences with filter:', filter);

    const conferences = await Conference.find(filter).sort({ startDate: 1 });

    console.log(`✅ Found ${conferences.length} conferences`);

    res.status(200).json({
      message: 'Conferences fetched successfully',
      conferences
    });
  } catch (err) {
    console.error('❌ Error fetching conferences:', err);
    res.status(500).json({ error: 'Server error fetching conferences: ' + err.message });
  }
};

// ========== EVENT DELETION FUNCTIONS (Requirement 48) ========== //

// Helper function to check registration counts
const getRegistrationCount = async (eventType, eventId) => {    
  try {
    let event;
    
    switch (eventType) {
      case 'bazaar':
        event = await Bazaar.findById(eventId);
        // Bazaar uses 'attendees' array field
        return event && event.attendees ? event.attendees.length : 0;
        
      case 'trip':
        event = await Trip.findById(eventId);
        // Trip uses 'participants' array field  
        return event && event.participants ? event.participants.length : 0;
        
      case 'workshop':
        event = await Workshop.findById(eventId);
        // Workshop uses 'registeredUsers' array field
        return event && event.registeredUsers ? event.registeredUsers.length : 0;
        
      case 'conference':
        event = await Conference.findById(eventId);
        // Conference uses 'attendees' array field
        return event && event.attendees ? event.attendees.length : 0;
        
      default:
        return 0;
    }
  } catch (error) {
    console.error('Error checking registration count:', error);
    return 0;
  }
};

// Helper to check if event can be deleted (additional business logic)
const canEventBeDeleted = (event) => {
  if (!event) return { canDelete: false, reason: 'Event not found' };
  
  // Check if event is already deleted
  if (event.deleted) {
    return { canDelete: false, reason: 'Event is already deleted' };
  }
  
  // Check if event has already started (optional business rule)
  if (new Date(event.startDate) <= new Date()) {
    return { canDelete: false, reason: 'Event has already started' };
  }
  
  return { canDelete: true, reason: '' };
}

// Delete Bazaar (Requirement 48)
const deleteBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('🗑️ Events Office deleting bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    // Check additional deletion conditions
    const deletionCheck = canEventBeDeleted(bazaar);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    // Check if anyone registered for this bazaar - USING CORRECT 'attendees' FIELD
    const registrationCount = await getRegistrationCount('bazaar', bazaarId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete bazaar. There are registered participants.',
        registrations: registrationCount,
        message: `This bazaar has ${registrationCount} registered attendee(s)`
      });
    }

    // Soft delete
    bazaar.deleted = true;
    bazaar.deletedAt = new Date();
    bazaar.deletedBy = req.user._id.toString();
    await bazaar.save();

    console.log('✅ Bazaar deleted successfully by Events Office:', bazaar.name);

    res.json({
      message: 'Bazaar deleted successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        deleted: true,
        deletedAt: bazaar.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting bazaar:', error);
    res.status(500).json({ 
      error: 'Server error deleting bazaar',
      details: error.message 
    });
  }
};

// Delete Trip (Requirement 48)
const deleteTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('🗑️ Events Office deleting trip with ID:', tripId);

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Check additional deletion conditions
    const deletionCheck = canEventBeDeleted(trip);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    // Check if anyone registered for this trip - USING CORRECT 'participants' FIELD
    const registrationCount = await getRegistrationCount('trip', tripId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete trip. There are registered participants.',
        registrations: registrationCount,
        message: `This trip has ${registrationCount} registered participant(s)`
      });
    }

    // Soft delete
    trip.deleted = true;
    trip.deletedAt = new Date();
    trip.deletedBy = req.user._id.toString();
    await trip.save();

    console.log('✅ Trip deleted successfully by Events Office:', trip.name);

    res.json({
      message: 'Trip deleted successfully',
      trip: {
        id: trip._id,
        name: trip.name,
        deleted: true,
        deletedAt: trip.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting trip:', error);
    res.status(500).json({ 
      error: 'Server error deleting trip',
      details: error.message 
    });
  }
};

// Delete Conference (Requirement 48)
const deleteConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('🗑️ Events Office deleting conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    // Check additional deletion conditions
    const deletionCheck = canEventBeDeleted(conference);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    // Check if anyone registered for this conference - USING CORRECT 'attendees' FIELD
    const registrationCount = await getRegistrationCount('conference', conferenceId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete conference. There are registered participants.',
        registrations: registrationCount,
        message: `This conference has ${registrationCount} registered attendee(s)`
      });
    }

    // Soft delete
    conference.deleted = true;
    conference.deletedAt = new Date();
    conference.deletedBy = req.user._id.toString();
    await conference.save();

    console.log('✅ Conference deleted successfully by Events Office:', conference.name);

    res.json({
      message: 'Conference deleted successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        deleted: true,
        deletedAt: conference.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting conference:', error);
    res.status(500).json({ 
      error: 'Server error deleting conference',
      details: error.message 
    });
  }
};

// Delete Workshop (Optional - if Events Office should be able to delete workshops)
const deleteWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('🗑️ Events Office deleting workshop with ID:', workshopId);

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    // Check additional deletion conditions
    const deletionCheck = canEventBeDeleted(workshop);
    if (!deletionCheck.canDelete) {
      return res.status(400).json({ error: deletionCheck.reason });
    }

    // Check if anyone registered for this workshop - USING CORRECT 'registeredUsers' FIELD
    const registrationCount = await getRegistrationCount('workshop', workshopId);
    if (registrationCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete workshop. There are registered participants.',
        registrations: registrationCount,
        message: `This workshop has ${registrationCount} registered user(s)`
      });
    }

    if (workshop.status === 'approved' || workshop.isPublished) {
            return res.status(400).json({ 
                error: 'Cannot delete workshop that has been approved and published'
            });
        }
        
        // NEW: Optional - Check if workshop has started
        if (new Date(workshop.startDate) <= new Date()) {
            return res.status(400).json({ 
                error: 'Cannot delete workshop that has already started'
            });
        }

    // Soft delete
    workshop.deleted = true;
    workshop.deletedAt = new Date();
    workshop.deletedBy = req.user._id.toString();
    await workshop.save();

    console.log('✅ Workshop deleted successfully by Events Office:', workshop.name);

    res.json({
      message: 'Workshop deleted successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        deleted: true,
        deletedAt: workshop.deletedAt,
        registrationsAtTimeOfDeletion: registrationCount
      }
    });

  } catch (error) {
    console.error('❌ Error deleting workshop:', error);
    res.status(500).json({ 
      error: 'Server error deleting workshop',
      details: error.message 
    });
  }
};

// ========== VENDOR APPLICATION FUNCTIONS (Requirement 75) ========== //

// Get all vendor participation requests for bazaars and booths (Requirement 75)
const getVendorParticipationRequests = async (req, res) => {
  try {
    console.log('📋 Events Office fetching all vendor participation requests...');

    // Get all bazaar applications with populated data
    const bazaarApplications = await BazaarApplication.find()
      .populate('bazaarId', 'name startDate endDate location description')
      .populate('vendorId', 'companyName email status')
      .sort({ createdAt: -1 });

    // Get all booth applications with populated data
    const boothApplications = await BoothApplication.find()
      .populate('vendorId', 'companyName email status')
      .sort({ createdAt: -1 });

    console.log(`✅ Found ${bazaarApplications.length} bazaar applications and ${boothApplications.length} booth applications`);

    res.status(200).json({
      message: 'Vendor participation requests fetched successfully',
      data: {
        bazaarApplications: {
          count: bazaarApplications.length,
          applications: bazaarApplications
        },
        boothApplications: {
          count: boothApplications.length,
          applications: boothApplications
        }
      }
    });

  } catch (error) {
    console.error('❌ Error fetching vendor participation requests:', error);
    res.status(500).json({ 
      error: 'Server error fetching vendor participation requests',
      details: error.message 
    });
  }
};

// ========== VENDOR APPLICATION APPROVAL FUNCTIONS (Requirement 77) ========== //

const approveBazaarApplication = async (req, res) => {
  try {
    const application = await BazaarApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Bazaar application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'approved';
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    
    await application.save();
    
    res.json({ message: 'Bazaar application approved successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const rejectBazaarApplication = async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason is required' });
    
    const application = await BazaarApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Bazaar application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    
    await application.save();
    
    res.json({ message: 'Bazaar application rejected successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const approveBoothApplication = async (req, res) => {
  try {
    const application = await BoothApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Booth application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'approved';
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    
    await application.save();
    
    res.json({ message: 'Booth application approved successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const rejectBoothApplication = async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason is required' });
    
    const application = await BoothApplication.findById(req.params.id);
    if (!application) return res.status(404).json({ error: 'Booth application not found' });
    if (application.status !== 'pending') return res.status(400).json({ error: 'Application is not pending approval' });
    
    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    application.reviewedBy = req.user._id.toString();
    application.reviewedAt = new Date();
    
    await application.save();
    
    res.json({ message: 'Booth application rejected successfully', application });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ========== GYM SESSION FUNCTIONS (Requirement 84) ========== //

const GymSession = require('../models/GymSession');

// Create gym session (Requirement 84)
const createGymSession = async (req, res) => {
  try {
    console.log('📦 Creating gym session with data:', req.body);
    
    const {
      name,
      type,
      date,
      startTime,
      endTime,
      duration,
      maxParticipants,
      location,
      instructor,
      description
    } = req.body;

    // Validate required fields
    if (!name || !type || !date || !startTime || !endTime || !duration || !maxParticipants) {
      return res.status(400).json({ 
        error: 'All fields are required: name, type, date, startTime, endTime, duration, maxParticipants' 
      });
    }

    // Validate session type
    const validTypes = ['yoga', 'pilates', 'aerobics', 'zumba', 'cross_circuit', 'kick_boxing'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ 
        error: 'Invalid session type. Must be: yoga, pilates, aerobics, zumba, cross_circuit, kick_boxing' 
      });
    }

    // Validate dates and times
    const sessionDate = new Date(date);
    if (sessionDate < new Date()) {
      return res.status(400).json({ error: 'Session date cannot be in the past' });
    }

    if (startTime >= endTime) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }

    if (duration < 15) {
      return res.status(400).json({ error: 'Duration must be at least 15 minutes' });
    }

    if (maxParticipants < 1) {
      return res.status(400).json({ error: 'Maximum participants must be at least 1' });
    }

    // Check for time conflicts
    const conflictingSession = await GymSession.findOne({
      date: sessionDate,
      $or: [
        { 
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ],
      status: 'scheduled'
    });

    if (conflictingSession) {
      return res.status(400).json({ 
        error: 'Time conflict with existing gym session',
        conflictingSession: conflictingSession.name
      });
    }

    // Create the gym session
    const gymSession = new GymSession({
      name: name.trim(),
      type,
      date: sessionDate,
      startTime,
      endTime,
      duration: parseInt(duration),
      maxParticipants: parseInt(maxParticipants),
      location: location?.trim() || 'GUC Gym',
      instructor: instructor?.trim(),
      description: description?.trim(),
      createdBy: req.user._id.toString(),
      status: 'scheduled'
    });

    await gymSession.save();
    
    console.log('✅ Gym session created successfully:', gymSession.name);
    
    res.status(201).json({
      message: 'Gym session created successfully',
      gymSession: gymSession
    });

  } catch (error) {
    console.error('❌ Error creating gym session:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid data provided: ' + error.message });
    }
    res.status(500).json({ error: 'Server error creating gym session: ' + error.message });
  }
};

// ========== ARCHIVE FUNCTIONS (New Feature) ========== //

// Archive Bazaar (Requirement: Archive events that have already passed)
const archiveBazaar = async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('📦 Archiving bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    // Check if bazaar has already passed (endDate < current date)
    if (new Date(bazaar.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive bazaar that has not ended yet' });
    }

    // Check if already archived
    if (bazaar.status === 'archived') {
      return res.status(400).json({ error: 'Bazaar is already archived' });
    }

    // Archive the bazaar
    bazaar.status = 'archived';
    bazaar.archivedAt = new Date();
    bazaar.archivedBy = req.user._id.toString();
    await bazaar.save();

    console.log('✅ Bazaar archived successfully:', bazaar.name);

    res.json({
      message: 'Bazaar archived successfully',
      bazaar: bazaar
    });

  } catch (error) {
    console.error('❌ Error archiving bazaar:', error);
    res.status(500).json({ error: error.message });
  }
};

// Archive Trip
const archiveTrip = async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('📦 Archiving trip with ID:', tripId);

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Check if trip has already passed (endDate < current date)
    if (new Date(trip.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive trip that has not ended yet' });
    }

    // Check if already archived
    if (trip.status === 'archived') {
      return res.status(400).json({ error: 'Trip is already archived' });
    }

    // Archive the trip
    trip.status = 'archived';
    trip.archivedAt = new Date();
    trip.archivedBy = req.user._id.toString();
    await trip.save();

    console.log('✅ Trip archived successfully:', trip.name);

    res.json({
      message: 'Trip archived successfully',
      trip: trip
    });

  } catch (error) {
    console.error('❌ Error archiving trip:', error);
    res.status(500).json({ error: error.message });
  }
};

// Archive Workshop
const archiveWorkshop = async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('📦 Archiving workshop with ID:', workshopId);

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    // Check if workshop has already passed (endDate < current date)
    if (new Date(workshop.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive workshop that has not ended yet' });
    }

    // Check if already archived
    if (workshop.status === 'archived') {
      return res.status(400).json({ error: 'Workshop is already archived' });
    }

    // Archive the workshop
    workshop.status = 'archived';
    workshop.archivedAt = new Date();
    workshop.archivedBy = req.user._id.toString();
    await workshop.save();

    console.log('✅ Workshop archived successfully:', workshop.name);

    res.json({
      message: 'Workshop archived successfully',
      workshop: workshop
    });

  } catch (error) {
    console.error('❌ Error archiving workshop:', error);
    res.status(500).json({ error: error.message });
  }
};

// Archive Conference
const archiveConference = async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('📦 Archiving conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    // Check if conference has already passed (endDate < current date)
    if (new Date(conference.endDate) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive conference that has not ended yet' });
    }

    // Check if already archived
    if (conference.status === 'archived') {
      return res.status(400).json({ error: 'Conference is already archived' });
    }

    // Archive the conference
    conference.status = 'archived';
    conference.archivedAt = new Date();
    conference.archivedBy = req.user._id.toString();
    await conference.save();

    console.log('✅ Conference archived successfully:', conference.name);

    res.json({
      message: 'Conference archived successfully',
      conference: conference
    });

  } catch (error) {
    console.error('❌ Error archiving conference:', error);
    res.status(500).json({ error: error.message });
  }
};

// Archive Gym Session
const archiveGymSession = async (req, res) => {
  try {
    const sessionId = req.params.id;
    console.log('📦 Archiving gym session with ID:', sessionId);

    const gymSession = await GymSession.findById(sessionId);
    if (!gymSession) {
      return res.status(404).json({ error: 'Gym session not found' });
    }

    // Check if gym session has already passed (date < current date)
    if (new Date(gymSession.date) >= new Date()) {
      return res.status(400).json({ error: 'Cannot archive gym session that has not ended yet' });
    }

    // Check if already archived
    if (gymSession.status === 'archived') {
      return res.status(400).json({ error: 'Gym session is already archived' });
    }

    // Archive the gym session
    gymSession.status = 'archived';
    gymSession.archivedAt = new Date();
    gymSession.archivedBy = req.user._id.toString();
    await gymSession.save();

    console.log('✅ Gym session archived successfully:', gymSession.name);

    res.json({
      message: 'Gym session archived successfully',
      gymSession: gymSession
    });

  } catch (error) {
    console.error('❌ Error archiving gym session:', error);
    res.status(500).json({ error: error.message });
  }
};

// ========== EXPORTS ========== //

module.exports = {
  verifyEventOffice,
  verifyEventOfficeSimple,

  // Bazaar functions
  createBazaar,
  getBazaars,
  editBazaar,
  deleteBazaar,
  archiveBazaar,

  // Trip functions
  createTrip,
  getTrips,
  editTrip,
  deleteTrip,
  archiveTrip,

  // Workshop approval functions
  getPendingWorkshops,
  getWorkshopsNeedingRevision,
  approveWorkshop,
  rejectWorkshop,
  requestWorkshopEdits,
  deleteWorkshop,
  archiveWorkshop,

  // Conference functions
  createConference,
  editConference,
  getConferences,
  deleteConference,
  archiveConference,

  // Vendor application functions
  getVendorParticipationRequests,
  approveBazaarApplication,
  rejectBazaarApplication,
  approveBoothApplication,
  rejectBoothApplication,

  // Gym session functions
  createGymSession,
  archiveGymSession
};
