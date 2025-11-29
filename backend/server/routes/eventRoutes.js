const express = require('express');
const router = express.Router();
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const Conference = require('../models/Conference');
const { getVendorParticipationRequests, approveBazaarApplication,
  rejectBazaarApplication, approveBoothApplication, rejectBoothApplication} = require('../controllers/eventController');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
const eventController = require('../controllers/eventController');
const { verifyEventOffice} = require('../controllers/eventController');
const XLSX = require('xlsx');
const Registration = require('../models/Registration');
const { getAttendanceReport, getSalesReport } = require('../controllers/reportController');

// Apply Event Office middleware to all routes
router.use(verifyEventOffice);
// ==================== UNIFIED EVENT FILTERING ROUTE ====================

// ==================== UNIFIED EVENT FILTERING ROUTE ====================

router.get('/filter', async (req, res) => {
  try {
    console.log('🔍 Unified event filtering requested');
    await eventController.getAllEventsWithFilters(req, res);
  } catch (error) {
    console.error('❌ Error in event filter route:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to filter events',
      error: error.message
    });
  }
});
// Test route
router.get('/test', (req, res) => {
  res.json({ message: 'Event routes are working!' });
});

// Attendance report for Events Office
router.get('/reports/attendance', getAttendanceReport);

// Sales report for Events Office
router.get('/reports/sales', getSalesReport);

// REPLACE the entire getRegistrationCount function with this:
const getRegistrationCount = (doc) => {
  if (!doc) return 0;

  // Check for registration arrays that actually exist in your models
  const candidates = [
    doc.attendees,
    doc.participants,
    doc.registeredUsers,
    doc.registrations
  ];

  for (const arr of candidates) {
    if (Array.isArray(arr)) return arr.length;
  }

  // If no array found, return 0 (allow deletion)
  return 0;
};

// ==================== BAZAAR ROUTES ====================

router.get('/bazaars', async (req, res) => {
  try {
    console.log('📋 Fetching all bazaars...');
    
    // Get bazaars first
    const bazaars = await Bazaar.find({ deleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .lean();
    
    console.log(`✅ Found ${bazaars.length} bazaars`);

    // Get all approved applications in one query instead of per-bazaar
    const bazaarIds = bazaars.map(b => b._id);
    const approvedApplications = await BazaarApplication.find({
      bazaarId: { $in: bazaarIds },
      status: 'approved',
      cancelled: { $ne: true }
    })
    .populate('vendorId', 'companyName email logo status')
    .select('vendorId boothSize attendees participationFee paymentStatus bazaarId')
    .lean();

    // Group applications by bazaarId for efficient lookup
    const applicationsByBazaar = {};
    approvedApplications.forEach(app => {
      const bazaarId = app.bazaarId.toString();
      if (!applicationsByBazaar[bazaarId]) {
        applicationsByBazaar[bazaarId] = [];
      }
      applicationsByBazaar[bazaarId].push(app);
    });

    // Build response with vendors
    const bazaarsWithVendors = bazaars.map(bazaar => {
      const bazaarId = bazaar._id.toString();
      const applications = applicationsByBazaar[bazaarId] || [];
      
      const vendors = applications.map(app => ({
        _id: app.vendorId?._id || app.vendorId,
        companyName: app.vendorId?.companyName || 'Unknown Vendor',
        email: app.vendorId?.email || '',
        logo: app.vendorId?.logo || null,
        boothSize: app.boothSize,
        attendees: app.attendees || [],
        participationFee: app.participationFee || 0,
        paymentStatus: app.paymentStatus || 'pending'
      }));

      return {
        ...bazaar,
        vendors: vendors,
        vendorCount: vendors.length
      };
    });

    res.json({
      message: 'Bazaars fetched successfully',
      bazaars: bazaarsWithVendors
    });
  } catch (error) {
    console.error('❌ Error fetching bazaars:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/bazaars/create', async (req, res) => {
  try {
    console.log('📦 Creating bazaar with data:', req.body);

    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const bazaar = new Bazaar({
      name,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location,
      description,
      registrationDeadline: new Date(registrationDeadline),
      createdBy: req.user._id
    });

    await bazaar.save();
    console.log('✅ Bazaar saved successfully');

    res.json({
      message: 'Bazaar created successfully',
      bazaar
    });
  } catch (error) {
    console.error('❌ Error creating bazaar:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/bazaars/:id', async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('✏️ Editing bazaar with ID:', bazaarId);
    console.log('📦 Edit data:', req.body);

    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    if (new Date(bazaar.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit bazaar that has already started' });
    }

    if (name) bazaar.name = name;
    if (startDate) bazaar.startDate = new Date(startDate);
    if (endDate) bazaar.endDate = new Date(endDate);
    if (location) bazaar.location = location;
    if (description) bazaar.description = description;
    if (registrationDeadline) bazaar.registrationDeadline = new Date(registrationDeadline);

    await bazaar.save();
    console.log('✅ Bazaar updated successfully');

    res.json({
      message: 'Bazaar updated successfully',
      bazaar
    });
  } catch (error) {
    console.error('❌ Error updating bazaar:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/bazaars/:id', async (req, res) => {
  try {
    const bazaarId = req.params.id;
    console.log('🗑️ Deleting bazaar with ID:', bazaarId);

    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ error: 'Bazaar not found' });
    }

    // Check if bazaar has already been soft-deleted
    if (bazaar.deleted) {
      return res.status(400).json({ error: 'Bazaar has already been deleted' });
    }

    // Check if anyone registered for this bazaar
    const registrationCount = getRegistrationCount(bazaar);
    if (registrationCount > 0) {
      return res.status(400).json({
        error: 'Cannot delete bazaar. There are registered participants.',
        registrations: registrationCount
      });
    }

    // Soft delete the bazaar
    bazaar.deleted = true;
    bazaar.deletedAt = new Date();
    await bazaar.save();

    console.log('✅ Bazaar soft-deleted successfully');

    res.json({
      message: 'Bazaar deleted successfully',
      bazaar: {
        id: bazaar._id,
        name: bazaar.name,
        deleted: bazaar.deleted,
        deletedAt: bazaar.deletedAt
      }
    });

  } catch (error) {
    console.error('❌ Error deleting bazaar:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==================== TRIP ROUTES ====================

router.get('/trips', async (req, res) => {
  try {
    console.log('📋 Fetching all trips...');
    const trips = await Trip.find().sort({ createdAt: -1 });
    console.log(`✅ Found ${trips.length} trips`);

    res.json({
      message: 'Trips fetched successfully',
      trips
    });
  } catch (error) {
    console.error('❌ Error fetching trips:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/trips/create', async (req, res) => {
  try {
    console.log('📦 Creating trip with data:', req.body);

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    if (!name || !location || !price || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const trip = new Trip({
      name,
      location,
      price: parseFloat(price),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      description,
      capacity: parseInt(capacity),
      registrationDeadline: new Date(registrationDeadline),
      createdBy: req.user._id
    });

    await trip.save();
    console.log('✅ Trip saved successfully');

    res.json({
      message: 'Trip created successfully',
      trip
    });
  } catch (error) {
    console.error('❌ Error creating trip:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/trips/:id', async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('✏️ Editing trip with ID:', tripId);
    console.log('📦 Edit data:', req.body);

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    if (new Date(trip.startDate) <= new Date()) {
      return res.status(400).json({ error: 'Cannot edit trip that has already started' });
    }

    if (name) trip.name = name;
    if (location) trip.location = location;
    if (price) trip.price = parseFloat(price);
    if (startDate) trip.startDate = new Date(startDate);
    if (endDate) trip.endDate = new Date(endDate);
    if (description) trip.description = description;
    if (capacity) trip.capacity = parseInt(capacity);
    if (registrationDeadline) trip.registrationDeadline = new Date(registrationDeadline);

    await trip.save();
    console.log('✅ Trip updated successfully');

    res.json({
      message: 'Trip updated successfully',
      trip
    });
  } catch (error) {
    console.error('❌ Error updating trip:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/trips/:id', async (req, res) => {
  try {
    const tripId = req.params.id;
    console.log('🗑️ Deleting trip with ID:', tripId);

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Check if trip has already been soft-deleted
    if (trip.deleted) {
      return res.status(400).json({ error: 'Trip has already been deleted' });
    }

    // Check if anyone registered for this trip
    const registrationCount = getRegistrationCount(trip);
    if (registrationCount > 0) {
      return res.status(400).json({
        error: 'Cannot delete trip. There are registered participants.',
        registrations: registrationCount
      });
    }

    // Soft delete the trip
    trip.deleted = true;
    trip.deletedAt = new Date();
    await trip.save();

    console.log('✅ Trip soft-deleted successfully');

    res.json({
      message: 'Trip deleted successfully',
      trip: {
        id: trip._id,
        name: trip.name,
        deleted: trip.deleted,
        deletedAt: trip.deletedAt
      }
    });

  } catch (error) {
    console.error('❌ Error deleting trip:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==================== WORKSHOP MANAGEMENT ROUTES ====================

router.get('/workshops', async (req, res) => {
  try {
    console.log('📋 Fetching all workshops...');
    const workshops = await Workshop.find().sort({ createdAt: -1 });
    console.log(`✅ Found ${workshops.length} workshops`);

    res.json({
      message: 'Workshops fetched successfully',
      workshops
    });
  } catch (error) {
    console.error('❌ Error fetching workshops:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATED: Only show pending workshops, not needs_revision
router.get('/workshops/pending', async (req, res) => {
  try {
    console.log('📋 Fetching pending workshops...');

    const workshops = await Workshop.find({
      status: 'pending'  // Only pending, not needs_revision
    }).sort({ createdAt: -1 });

    console.log(`✅ Found ${workshops.length} pending workshops`);

    res.json({
      message: 'Pending workshops fetched successfully',
      workshops
    });
  } catch (error) {
    console.error('❌ Error fetching pending workshops:', error);
    res.status(500).json({ error: error.message });
  }
});

// NEW: Get workshops needing revision separately
router.get('/workshops/needing-revision', async (req, res) => {
  try {
    console.log('📋 Fetching workshops needing revision...');

    const workshops = await Workshop.find({
      status: 'needs_revision'
    }).sort({ lastEditedAt: -1 });

    console.log(`✅ Found ${workshops.length} workshops needing revision`);

    res.json({
      message: 'Workshops needing revision fetched successfully',
      workshops
    });
  } catch (error) {
    console.error('❌ Error fetching workshops needing revision:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/workshops/status/:status', async (req, res) => {
  try {
    const { status } = req.params;
    console.log(`📋 Fetching ${status} workshops...`);

    const workshops = await Workshop.find({ status }).sort({ createdAt: -1 });

    res.json({
      message: `${status} workshops fetched successfully`,
      workshops
    });
  } catch (error) {
    console.error('❌ Error fetching workshops by status:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATED: Approve workshop and lock it
router.put('/workshops/:id/accept', async (req, res) => {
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
    workshop.approvedBy = req.user._id;
    workshop.isPublished = true;
    workshop.approvedAt = Date.now();
    workshop.rejectionReason = undefined;
    workshop.revisionNotes = undefined; // Clear revision notes
    workshop.lastEditedBy = 'events_office'; // Mark as locked

    await workshop.save();

    console.log('✅ Workshop accepted, published, and LOCKED');

    res.json({
      message: 'Workshop accepted and published successfully. Professor can no longer edit.',
      workshop
    });
  } catch (error) {
    console.error('❌ Error accepting workshop:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATED: Reject workshop
router.put('/workshops/:id/reject', async (req, res) => {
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
    workshop.rejectionReason = rejectionReason;
    workshop.approvedBy = req.user._id;
    workshop.isPublished = false;
    workshop.revisionNotes = undefined;
    workshop.lastEditedBy = 'events_office';

    await workshop.save();

    console.log('✅ Workshop rejected');

    res.json({
      message: 'Workshop rejected successfully',
      workshop
    });
  } catch (error) {
    console.error('❌ Error rejecting workshop:', error);
    res.status(500).json({ error: error.message });
  }
});

// UPDATED: Request edits - send back to professor
router.put('/workshops/:id/request-edits', async (req, res) => {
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
    workshop.revisionNotes = revisionNotes;
    workshop.approvedBy = req.user._id;
    workshop.isPublished = false;
    workshop.rejectionReason = undefined;
    workshop.lastEditedBy = 'events_office';
    workshop.lastEditedAt = new Date();

    await workshop.save();

    console.log('✅ Edit request sent to professor');

    res.json({
      message: 'Edit request sent successfully. Professor can now make changes.',
      workshop
    });
  } catch (error) {
    console.error('❌ Error requesting edits:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/workshops/:id', async (req, res) => {
  try {
    const workshopId = req.params.id;
    console.log('🗑️ Deleting workshop with ID:', workshopId);

    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ error: 'Workshop not found' });
    }

    // Check if workshop has already been soft-deleted
    if (workshop.deleted) {
      return res.status(400).json({ error: 'Workshop has already been deleted' });
    }

    // Check if anyone registered for this workshop
    const registrationCount = getRegistrationCount(workshop);
    if (registrationCount > 0) {
      return res.status(400).json({
        error: 'Cannot delete workshop. There are registered participants.',
        registrations: registrationCount
      });
    }

    // Soft delete the workshop
    workshop.deleted = true;
    workshop.deletedAt = new Date();
    await workshop.save();

    console.log('✅ Workshop soft-deleted successfully');

    res.json({
      message: 'Workshop deleted successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        deleted: workshop.deleted,
        deletedAt: workshop.deletedAt
      }
    });

  } catch (error) {
    console.error('❌ Error deleting workshop:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==================== CONFERENCE MANAGEMENT ROUTES ====================

router.get('/conferences', async (req, res) => {
  try {
    console.log('📋 Fetching all conferences...');
    const conferences = await Conference.find().sort({ createdAt: -1 });
    console.log(`✅ Found ${conferences.length} conferences`);

    res.json({
      message: 'Conferences fetched successfully',
      conferences
    });
  } catch (error) {
    console.error('❌ Error fetching conferences:', error);
    res.status(500).json({ error: error.message });
  }
});

// TEST ROUTE FOR DEBUGGING
router.post('/conferences/test', async (req, res) => {
  try {
    console.log('🧪 Test conference creation - Body:', req.body);
    console.log('🧪 Test conference creation - Headers:', req.headers);
    console.log('🧪 Test conference creation - User:', req.user);

    // Test with hardcoded data first
    const testConference = new Conference({
      name: "Test Conference",
      startDate: new Date('2024-12-15'),
      endDate: new Date('2024-12-16'),
      description: "Test description",
      agenda: "Test agenda",
      requiredBudget: 5000,
      fundingSource: "GUC",
      location: "GUC Cairo",
      createdBy: req.user._id,
      status: "published",
      isPublic: true
    });

    await testConference.save();

    console.log('✅ Test conference created successfully');

    res.json({
      message: 'Test conference created successfully!',
      conference: testConference
    });
  } catch (error) {
    console.error('❌ Test conference error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/conferences/create', async (req, res) => {
  try {
    console.log('📦 Creating conference with data:', req.body);
    console.log('👤 User creating conference:', req.user);

    const {
      name, startDate, endDate, description, agenda,
      websiteLink, requiredBudget, fundingSource, extraResources,
      location, capacity, registrationDeadline
    } = req.body;

    // Validate required fields
    if (!name || !startDate || !endDate || !description || !agenda || !requiredBudget || !fundingSource) {
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    console.log('✅ All required fields present');

    const conference = new Conference({
      name,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      description,
      agenda,
      websiteLink: websiteLink || '',
      requiredBudget: parseFloat(requiredBudget),
      fundingSource,
      extraResources: extraResources || '',
      location: location || 'GUC Cairo',
      createdBy: req.user._id,
      capacity: capacity ? parseInt(capacity) : undefined,
      registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : undefined,
      status: 'published',
      isPublic: true
    });

    console.log('📝 Conference object created:', conference);

    await conference.save();
    console.log('✅ Conference saved successfully');

    const populatedConference = await Conference.findById(conference._id)
      .populate('createdBy', 'name email');

    res.json({
      message: 'Conference created successfully',
      conference: populatedConference
    });
  } catch (error) {
    console.error('❌ Error creating conference:', error);
    res.status(500).json({ error: error.message });
  }
});

router.put('/conferences/:id', async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('✏️ Editing conference with ID:', conferenceId);
    console.log('📦 Edit data:', req.body);

    const {
      name, startDate, endDate, description, agenda,
      websiteLink, requiredBudget, fundingSource, extraResources
    } = req.body;

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    if (name) conference.name = name;
    if (startDate) conference.startDate = new Date(startDate);
    if (endDate) conference.endDate = new Date(endDate);
    if (description) conference.description = description;
    if (agenda) conference.agenda = agenda;
    if (websiteLink !== undefined) conference.websiteLink = websiteLink;
    if (requiredBudget) conference.requiredBudget = parseFloat(requiredBudget);
    if (fundingSource) conference.fundingSource = fundingSource;
    if (extraResources !== undefined) conference.extraResources = extraResources;

    await conference.save();
    console.log('✅ Conference updated successfully');

    res.json({
      message: 'Conference updated successfully',
      conference
    });
  } catch (error) {
    console.error('❌ Error updating conference:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/conferences/:id', async (req, res) => {
  try {
    const conferenceId = req.params.id;
    console.log('🗑️ Deleting conference with ID:', conferenceId);

    const conference = await Conference.findById(conferenceId);
    if (!conference) {
      return res.status(404).json({ error: 'Conference not found' });
    }

    // Check if conference has already been soft-deleted
    if (conference.deleted) {
      return res.status(400).json({ error: 'Conference has already been deleted' });
    }

    // Check if anyone registered for this conference
    const registrationCount = getRegistrationCount(conference);
    if (registrationCount > 0) {
      return res.status(400).json({
        error: 'Cannot delete conference. There are registered participants.',
        registrations: registrationCount
      });
    }

    // Soft delete the conference
    conference.deleted = true;
    conference.deletedAt = new Date();
    await conference.save();

    console.log('✅ Conference soft-deleted successfully:', conference.name);

    // RETURN A PROPER JSON RESPONSE
    res.status(200).json({
      success: true,
      message: 'Conference deleted successfully',
      conference: {
        id: conference._id,
        name: conference.name,
        deleted: conference.deleted,
        deletedAt: conference.deletedAt
      }
    });

  } catch (error) {
    console.error('❌ Error deleting conference:', error);
    // RETURN A PROPER JSON ERROR RESPONSE
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== VENDOR APPLICATION ROUTES (Requirements 75 & 77) ====================

// Get all vendor applications (Requirement 75)
router.get('/vendor-applications', getVendorParticipationRequests);

// Approve/Reject bazaar applications (Requirement 77)
router.put('/bazaar-applications/:id/approve', approveBazaarApplication);
router.put('/bazaar-applications/:id/reject', rejectBazaarApplication);

// Approve/Reject booth applications (Requirement 77)
router.put('/booth-applications/:id/approve', approveBoothApplication);
router.put('/booth-applications/:id/reject', rejectBoothApplication);

// ==================== GYM SESSION ROUTES (Requirement 84) ====================

const GymSession = require('../models/GymSession');

router.get('/gym-sessions', async (req, res) => {
  try {
    console.log('📋 Fetching all gym sessions...');
    const gymSessions = await GymSession.find().sort({ date: 1, startTime: 1 });
    console.log(`✅ Found ${gymSessions.length} gym sessions`);

    res.json({
      message: 'Gym sessions fetched successfully',
      sessions: gymSessions  // Changed from 'gymSessions' to 'sessions' to match your frontend expectation
    });
  } catch (error) {
    console.error('❌ Error fetching gym sessions:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/gym-sessions', eventController.createGymSession);

// ========== ARCHIVE ROUTES (New Feature) ========== //

// Archive routes for events that have passed
router.put('/bazaars/:id/archive', verifyEventOffice, eventController.archiveBazaar);
router.put('/trips/:id/archive', verifyEventOffice, eventController.archiveTrip);
router.put('/workshops/:id/archive', verifyEventOffice, eventController.archiveWorkshop);
router.put('/conferences/:id/archive', verifyEventOffice, eventController.archiveConference);
router.put('/gym-sessions/:id/archive', verifyEventOffice, eventController.archiveGymSession);

// QR Code generation routes
router.post('/bazaars/:id/generate-qr', verifyEventOffice, eventController.generateBazaarQRCode);
router.post('/conferences/:id/generate-qr', verifyEventOffice, eventController.generateConferenceQRCode);

// ========== EXPORT REGISTRATIONS ROUTE ========== //

// Export registrations to XLSX
router.get('/export-registrations', async (req, res) => {
  try {
    const { eventId } = req.query;
    console.log('📊 Exporting registrations to XLSX for event:', eventId || 'all events');

    // Query registrations - filter by eventId if provided, exclude conferences
    let query = { kind: { $ne: 'conference' } };
    if (eventId) {
      query.eventId = eventId;
    }

    const registrations = await Registration.find(query)
    .populate('userId', 'firstName lastName email') // Populate user details if needed
    .sort({ createdAt: -1 })
    .lean();

    console.log(`✅ Found ${registrations.length} registrations to export`);

    // Prepare data for Excel
    const data = registrations.map(reg => ({
      'Full Name': reg.fullName,
      'Email': reg.email,
      'School ID': reg.schoolId,
      'Event Name': reg.eventName || 'N/A',
      'Event Type': reg.kind.charAt(0).toUpperCase() + reg.kind.slice(1), // Capitalize first letter
      'Registration Date': new Date(reg.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Auto-size columns
    const colWidths = [
      { wch: 20 }, // Full Name
      { wch: 30 }, // Email
      { wch: 15 }, // School ID
      { wch: 25 }, // Event Name
      { wch: 12 }, // Event Type
      { wch: 20 }  // Registration Date
    ];
    ws['!cols'] = colWidths;

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Registrations');

    // Generate buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    const eventSuffix = eventId ? `_${eventId}` : '_all';
    const filename = `event_registrations${eventSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Send the file
    res.send(buffer);

    console.log(`✅ Exported ${registrations.length} registrations to ${filename}`);

  } catch (error) {
    console.error('❌ Error exporting registrations:', error);
    res.status(500).json({
      message: 'Failed to export registrations',
      error: error.message
    });
  }
});

/// ==================== EVENT REVIEWS ROUTES ====================

// Get event reviews (ratings and comments) for Events Office
router.get('/:eventType/:eventId/reviews', async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    console.log('📊 Events Office fetching reviews for:', eventType, eventId);

    // Call the existing controller function
    await eventController.getEventReviews(req, res);
  } catch (error) {
    console.error('❌ Error in event reviews route:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch event reviews',
      error: error.message
    });
  }
});

module.exports = router;
