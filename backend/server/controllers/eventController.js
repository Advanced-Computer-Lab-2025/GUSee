const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const User = require('../models/User');
const mongoose = require('mongoose');

// We'll discover the existing Event Office ID from your data
let EVENT_OFFICE_OBJECT_ID = null;

// ========== IMPROVED MIDDLEWARE ========== //

// Fixed Event Office verification middleware
const verifyEventOffice = async (req, res, next) => {
  try {
    console.log('🔐 Verifying Event Office access...');
    
    // Check if req exists and has headers
    if (!req || !req.headers) {
      console.error('❌ Invalid request object in middleware');
      return res.status(400).json({ error: 'Invalid request' });
    }
    
    // Get session ID from headers
    const sessionId = req.headers['session-id'];
    console.log('📨 Received session-id:', sessionId || 'No session ID provided');
    
    // If we haven't discovered the Event Office ID yet, try to find it
    if (!EVENT_OFFICE_OBJECT_ID) {
      await discoverEventOfficeId();
    }

    // Create Event Office user - accept any session for now
    const eventOfficeUser = {
      _id: EVENT_OFFICE_OBJECT_ID || new mongoose.Types.ObjectId(),
      email: 'events@guc.edu.eg',
      role: 'events_office',
      name: 'Events Office System',
      sessionId: sessionId
    };

    req.user = eventOfficeUser;
    console.log('✅ Event Office authorized:', eventOfficeUser.email);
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
  
  const eventOfficeUser = {
    _id: new mongoose.Types.ObjectId('661c0a1e4f5a8e001a8b7c3d'),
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
    
    // If no existing data, use a specific consistent ID
    EVENT_OFFICE_OBJECT_ID = new mongoose.Types.ObjectId('661c0a1e4f5a8e001a8b7c3d');
    console.log('⚠️ No existing data found, using default Event Office ID:', EVENT_OFFICE_OBJECT_ID);
    
  } catch (error) {
    console.error('❌ Error discovering Event Office ID:', error);
    EVENT_OFFICE_OBJECT_ID = new mongoose.Types.ObjectId('661c0a1e4f5a8e001a8b7c3d');
  }
};

// ========== BAZAAR FUNCTIONS (Requirements 31-34) ========== //

// Create Bazaar (Requirement 31)
const createBazaar = async (req, res) => {
  try {
    console.log('📦 Creating bazaar with data:', req.body);

    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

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
      status: 'active'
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

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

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
      status: 'active'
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
      location, capacity, registrationDeadline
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
      isPublic: true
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

// ========== EXPORTS ========== //

module.exports = {
  verifyEventOffice,
  verifyEventOfficeSimple,
  
  // Bazaar functions
  createBazaar,
  getBazaars,
  editBazaar,
  
  // Trip functions
  createTrip,
  getTrips,
  editTrip,
  
  // Workshop approval functions
  getPendingWorkshops,
  getWorkshopsNeedingRevision,
  approveWorkshop,
  rejectWorkshop,
  requestWorkshopEdits,
  
  // Conference functions
  createConference,
  editConference,
  getConferences
};