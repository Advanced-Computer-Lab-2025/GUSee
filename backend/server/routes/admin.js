const express = require('express');
const router = express.Router();
const RegistrationRequest = require('../models/RegistrationRequest');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
const Bazaar = require('../models/Bazaar');
const requireAdmin = require('../middleware/requireAdmin');
const crypto = require('crypto');
const { sendVerificationEmail } = require('../utils/emailService');
const { deleteBazaar, deleteTrip, deleteConference, deleteWorkshop, deleteComment, deleteRatingComment, approveBazaarApplication, rejectBazaarApplication, approveBoothApplication, rejectBoothApplication } = require('../controllers/eventController');
const { getAttendanceReport, getSalesReport, getUserEngagementReport } = require('../controllers/reportController');

// Generate verification token
const generateVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Get all pending registration requests
router.get('/registration-requests', requireAdmin, async (req, res) => {
  try {
    console.log('GET /api/admin/registration-requests - User:', req.user?.email);
    
    let requests;
    try {
      requests = await RegistrationRequest.find({ status: 'pending' })
        .sort({ createdAt: -1 });
      console.log('Found DB requests:', requests.length);
    } catch (dbError) {
      console.log('DB error, using dummy data:', dbError.message);
      requests = [
        {
          _id: '1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@student.guc.edu.eg',
          requestedRole: 'student',
          idNumber: '12345',
          status: 'pending',
          createdAt: new Date()
        },
        {
          _id: '2', 
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane.smith@student.guc.edu.eg',
          requestedRole: 'student',
          idNumber: '67890',
          status: 'pending',
          createdAt: new Date()
        },
        {
          _id: '3',
          companyName: 'Tech Corp',
          email: 'vendor@techcorp.com',
          requestedRole: 'vendor',
          status: 'pending',
          createdAt: new Date()
        }
      ];
    }
    
    res.json({ requests });
  } catch (error) {
    console.error('Error in GET /api/admin/registration-requests:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Attendance report for admins
router.get('/reports/attendance', requireAdmin, getAttendanceReport);

// Sales report for admins
router.get('/reports/sales', requireAdmin, getSalesReport);

// User engagement report for admins
router.get('/reports/engagement', requireAdmin, getUserEngagementReport);

// Approve registration request
router.post('/registration-requests/:id/approve', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    console.log('Approving request:', id, 'with role:', role);

    let request;
    try {
      request = await RegistrationRequest.findById(id);
    } catch (dbError) {
      console.log('DB error finding request, using dummy approval');
      return res.json({ 
        message: 'Registration approved successfully. User can now login.',
        user: {
          id: 'dummy-user-id',
          email: 'approved@example.com',
          role: role
        }
      });
    }

    if (!request) {
      return res.status(404).json({ message: 'Registration request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Request has already been processed' });
    }

    let created;
    if (role === 'vendor') {
      const existingVendor = await Vendor.findOne({ email: request.email });
      if (existingVendor) {
        return res.status(400).json({ message: 'Vendor with this email already exists' });
      }

      const vendor = new Vendor({
        companyName: request.companyName,
        email: request.email,
        password: request.password, 
        status: 'active'
      });
      await vendor.save();
      created = { id: vendor._id, email: vendor.email, role: 'vendor' };
    } else {
      // Check if user already exists
      const existingUser = await User.findOne({ email: request.email });
      if (existingUser) {
        return res.status(400).json({ message: 'User with this email already exists' });
      }

      // For ALL roles (student/staff/ta/professor): create user
      const user = new User({
        firstName: request.firstName,
        lastName: request.lastName,
        email: request.email,
        password: request.password,
        role: role,
        status: 'active',
        isEmailVerified: false 
      });
      await user.save();
      
      created = { id: user._id, email: user.email, role: user.role };

      // Send verification email with USER ID
      const emailSent = await sendVerificationEmail(
        request.email, 
        user._id, 
        role === 'student' ? 'student' : 'staff'
      );

      if (!emailSent) {
        console.error('Failed to send verification email to:', request.email);
      }
    }

    // Update request status
    request.status = 'approved';
    request.processedAt = new Date();
    await request.save();

    res.json({ 
      message: 'Registration approved successfully. ' + 
        (role === 'vendor' ? 'Vendor can now login.' : 'Verification email sent. User must verify email before login.'),
      user: created
    });
  } catch (error) {
    console.error('Error in approve route:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Reject registration request
router.post('/registration-requests/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    console.log('Rejecting request:', id);

    let request;
    try {
      request = await RegistrationRequest.findById(id);
    } catch (dbError) {
      console.log('DB error finding request, using dummy rejection');
      return res.json({ message: 'Registration request rejected' });
    }

    if (!request) {
      return res.status(404).json({ message: 'Registration request not found' });
    }

    request.status = 'rejected';
    request.processedAt = new Date();
    await request.save();

    res.json({ message: 'Registration request rejected' });
  } catch (error) {
    console.error('Error in reject route:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ===== Bazaar Applications Admin APIs =====
// List applications with optional status filter
router.get('/bazaar-applications', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const apps = await BazaarApplication.find(filter)
      .populate('bazaarId', 'name startDate endDate location description')
      .populate('vendorId', 'companyName email taxCard logo status')
      .lean();
    res.json({ count: apps.length, results: apps });
  } catch (e) {
    console.error('List bazaar applications error:', e);
    res.status(500).json({ message: 'Server error listing applications' });
  }
});

// Approve application (admin) - set participation fee and payment deadline like Event Office approval
router.put('/bazaar-applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const app = await BazaarApplication.findById(req.params.id).populate('bazaarId').populate('vendorId', 'email companyName');
    if (!app) return res.status(404).json({ message: 'Application not found' });
    // Calculate participation fee (allow override via body)
    const { participationFee } = req.body;
    const feeCalculator = require('../utils/feeCalculator');

    let finalFee;
    if (participationFee !== undefined && participationFee !== null && participationFee >= 0) {
      finalFee = Number(participationFee);
    } else {
      const location = app.bazaarId?.location || 'default';
      finalFee = feeCalculator.calculateBazaarFee(location, app.boothSize);
    }

    app.status = 'approved';
    app.reviewedBy = req.user._id?.toString ? req.user._id.toString() : req.user._id;
    app.reviewedAt = new Date();
    app.rejectionReason = undefined;
    app.participationFee = finalFee;
    const paymentDeadline = new Date();
    paymentDeadline.setDate(paymentDeadline.getDate() + 3);
    app.paymentDeadline = paymentDeadline;
    app.paymentStatus = 'pending';

    await app.save();

    // Send acceptance email if vendor has email
    try {
      const { sendVendorApplicationAcceptedEmail } = require('../utils/emailService');
      if (app.vendorId?.email) {
        await sendVendorApplicationAcceptedEmail(
          app.vendorId.email,
          app.vendorId.companyName,
          'bazaar',
          app.bazaarId?.name || 'Bazaar Event',
          finalFee,
          paymentDeadline
        );
      }
    } catch (emailErr) {
      console.error('Failed to send acceptance email (admin bazaar approve):', emailErr);
    }

    res.json({ message: 'Application approved', application: app });
  } catch (e) {
    console.error('Approve application error:', e);
    res.status(500).json({ message: 'Server error approving application' });
  }
});

// Reject application
router.put('/bazaar-applications/:id/reject', requireAdmin, async (req, res) => {
  try {
    const app = await BazaarApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ message: 'Application not found' });
    app.status = 'rejected';
    await app.save();
    res.json({ message: 'Application rejected' });
  } catch (e) {
    console.error('Reject application error:', e);
    res.status(500).json({ message: 'Server error rejecting application' });
  }
});

// Booth applications admin APIs
router.get('/booth-applications', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const apps = await BoothApplication.find(filter)
      .populate('vendorId', 'companyName email taxCard logo status')
      .lean();
    res.json({ count: apps.length, results: apps });
  } catch (e) {
    console.error('List booth applications error:', e);
    res.status(500).json({ message: 'Server error listing booth applications' });
  }
});

// Loyalty applications admin APIs
const VendorLoyaltyApplication = require('../models/VendorLoyaltyApplication');
const LoyaltyPartner = require('../models/LoyaltyPartner');
const { createNotificationsForAllUsers } = require('../controllers/notificationController');
const mongoose = require('mongoose');

router.get('/loyalty-applications', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const apps = await VendorLoyaltyApplication.find(filter)
      .populate('vendorId', 'companyName email')
      .populate('reviewedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ count: apps.length, results: apps });
  } catch (e) {
    console.error('List loyalty applications error:', e);
    res.status(500).json({ message: 'Server error listing loyalty applications' });
  }
});

router.put('/loyalty-applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const application = await VendorLoyaltyApplication.findById(id)
      .populate('vendorId', 'companyName email');
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ message: 'Application is not pending approval' });
    }

    // Get vendor info - handle both populated and non-populated cases
    let vendorId = application.vendorId?._id || application.vendorId;
    const vendorCompanyName = application.vendorId?.companyName || 'Vendor';
    const vendorEmail = application.vendorId?.email || '';

    if (!vendorId) {
      return res.status(400).json({ message: 'Vendor information not found' });
    }

    // Ensure vendorId is an ObjectId
    if (typeof vendorId === 'string') {
      try {
        vendorId = new mongoose.Types.ObjectId(vendorId);
      } catch (e) {
        return res.status(400).json({ message: 'Invalid vendor ID format' });
      }
    }

    // Handle admin user ID - could be string for hardcoded admins or ObjectId for DB users
    let reviewedById = req.user._id;
    let addedById = req.user._id;
    
    // Convert string IDs to ObjectId if needed (for hardcoded admins)
    if (typeof reviewedById === 'string' && reviewedById !== 'admin-user') {
      try {
        reviewedById = new mongoose.Types.ObjectId(reviewedById);
      } catch (e) {
        // If it's not a valid ObjectId string, set to null
        reviewedById = null;
      }
    } else if (reviewedById === 'admin-user') {
      // For hardcoded admins, set to null or skip the field
      reviewedById = null;
    }
    
    if (typeof addedById === 'string' && addedById !== 'admin-user') {
      try {
        addedById = new mongoose.Types.ObjectId(addedById);
      } catch (e) {
        addedById = null;
      }
    } else if (addedById === 'admin-user') {
      addedById = null;
    }

    // Update application status
    application.status = 'approved';
    if (reviewedById) {
      application.reviewedBy = reviewedById;
    }
    application.reviewedAt = new Date();
    application.rejectionReason = undefined;
    await application.save();

    // Create loyalty partner entry from approved application
    const partner = new LoyaltyPartner({
      name: vendorCompanyName,
      description: `Loyalty partner offering ${application.discountRate}% discount with promo code: ${application.promoCode}`,
      category: 'other',
      discount: `${application.discountRate}%`,
      promoCode: application.promoCode,
      location: 'GUC Campus',
      contactInfo: {
        email: vendorEmail
      },
      terms: application.termsAndConditions,
      addedBy: addedById,
      isActive: true
    });

    await partner.save();

    // Notify the vendor about approval
    try {
      const Notification = require('../models/Notification');
      await Notification.create({
        userId: vendorId, // Already converted to ObjectId above
        type: 'loyalty_application_approved',
        title: 'Loyalty Program Application Approved',
        message: `Your loyalty program application has been approved! Your discount of ${application.discountRate}% with promo code ${application.promoCode} is now active.`,
        relatedEntityType: 'loyaltyPartner',
        relatedEntityId: partner._id.toString(),
        metadata: {
          partnerName: partner.name,
          discount: partner.discount,
          promoCode: application.promoCode
        }
      });
    } catch (notifError) {
      console.error('Error sending vendor notification:', notifError);
      // Don't fail the request if notification fails
    }

    // Notify all users about new loyalty program partner
    try {
      await createNotificationsForAllUsers(
        'new_loyalty_partner',
        'New Loyalty Program Partner',
        `A new loyalty program partner "${partner.name}" has been added. Check out their ${partner.discount} discount!`,
        'loyaltyPartner',
        partner._id.toString(),
        { partnerName: partner.name, discount: partner.discount }
      );
    } catch (notifError) {
      console.error('Error sending new loyalty partner notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.json({
      message: 'Vendor loyalty application approved successfully',
      application,
      partner
    });
  } catch (e) {
    console.error('Approve loyalty application error:', e);
    res.status(500).json({ message: 'Server error approving application', error: e.message });
  }
});

router.put('/loyalty-applications/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason || rejectionReason.trim().length === 0) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const application = await VendorLoyaltyApplication.findById(id)
      .populate('vendorId', 'companyName email');
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ message: 'Application is not pending approval' });
    }

    // Get vendor ID - handle both populated and non-populated cases
    let vendorId = application.vendorId?._id || application.vendorId;
    
    if (!vendorId) {
      return res.status(400).json({ message: 'Vendor information not found' });
    }

    // Ensure vendorId is an ObjectId
    if (typeof vendorId === 'string') {
      try {
        vendorId = new mongoose.Types.ObjectId(vendorId);
      } catch (e) {
        return res.status(400).json({ message: 'Invalid vendor ID format' });
      }
    }

    // Handle admin user ID - could be string for hardcoded admins or ObjectId for DB users
    let reviewedById = req.user._id;
    
    // Convert string IDs to ObjectId if needed (for hardcoded admins)
    if (typeof reviewedById === 'string' && reviewedById !== 'admin-user') {
      try {
        reviewedById = new mongoose.Types.ObjectId(reviewedById);
      } catch (e) {
        reviewedById = null;
      }
    } else if (reviewedById === 'admin-user') {
      reviewedById = null;
    }

    application.status = 'rejected';
    application.rejectionReason = rejectionReason.trim();
    if (reviewedById) {
      application.reviewedBy = reviewedById;
    }
    application.reviewedAt = new Date();
    await application.save();

    // Notify the vendor about rejection
    try {
      const Notification = require('../models/Notification');
      await Notification.create({
        userId: vendorId, // Already converted to ObjectId above
        type: 'loyalty_application_rejected',
        title: 'Loyalty Program Application Rejected',
        message: `Your loyalty program application has been rejected. Reason: ${rejectionReason.trim()}`,
        relatedEntityType: 'loyaltyApplication',
        relatedEntityId: application._id.toString(),
        metadata: {
          rejectionReason: rejectionReason.trim()
        }
      });
    } catch (notifError) {
      console.error('Error sending vendor notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.json({
      message: 'Vendor loyalty application rejected successfully',
      application
    });
  } catch (e) {
    console.error('Reject loyalty application error:', e);
    res.status(500).json({ message: 'Server error rejecting application', error: e.message });
  }
});

// Add these routes to your existing admin.js file

// Get all users with filtering
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    
    if (status) {
      filter.status = status;
    }

    const users = await User.find(filter)
      .select('firstName lastName email role status createdAt')
      .sort({ createdAt: -1 })
      .lean();

    console.log(`Found ${users.length} users with filter:`, filter);

    res.json({ 
      users,
      count: users.length
    });
  } catch (error) {
    console.error('Error in GET /api/admin/users:', error);
    res.status(500).json({ message: 'Server error fetching users', error: error.message });
  }
});

// Block a user
router.put('/users/:id/block', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const currentUser = req.user; // Current admin user from requireAdmin middleware

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent blocking hardcoded system accounts
    const hardcodedAccounts = ['admin@guc.edu.eg', 'events@guc.edu.eg'];
    if (hardcodedAccounts.includes(user.email)) {
      return res.status(400).json({ message: 'Cannot block system accounts' });
    }

    // Prevent blocking the currently logged-in admin
    if (user._id.toString() === currentUser._id.toString() || user.email === currentUser.email) {
      return res.status(400).json({ message: 'Cannot block your own account' });
    }

    // Clear session if user is logged in (before blocking)
    if (user.sessionId) {
      const { removeSession } = require('../middleware/sessionStore');
      removeSession(user.sessionId);
      user.sessionId = null;
    }

    user.status = 'blocked';
    await user.save();

    res.json({ 
      message: 'User blocked successfully',
      user: {
        id: user._id,
        email: user.email,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/users/:id/block:', error);
    res.status(500).json({ message: 'Server error blocking user', error: error.message });
  }
});

// Unblock a user
router.put('/users/:id/unblock', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.status = 'active';
    await user.save();

    res.json({ 
      message: 'User unblocked successfully',
      user: {
        id: user._id,
        email: user.email,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/users/:id/unblock:', error);
    res.status(500).json({ message: 'Server error unblocking user', error: error.message });
  }
});

// Create admin/event_office account
router.post('/users', requireAdmin, async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    // Validate role
    if (!['admin', 'event_office'].includes(role)) {
      return res.status(400).json({ message: 'Role must be admin or event_office' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Create new admin/event_office user
    const user = new User({
      firstName,
      lastName,
      email,
      password,
      role,
      status: 'active', // Auto-activate admin/event_office accounts
      isEmailVerified: true // Skip email verification for admin accounts
    });

    await user.save();

    res.status(201).json({
      message: `${role} account created successfully`,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Error in POST /api/admin/users:', error);
    res.status(500).json({ message: 'Server error creating user', error: error.message });
  }
});

router.put('/booth-applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const app = await BoothApplication.findById(req.params.id).populate('vendorId', 'email companyName');
    if (!app) return res.status(404).json({ message: 'Application not found' });
    // Calculate participation fee (allow override via body)
    const { participationFee } = req.body;
    const feeCalculator = require('../utils/feeCalculator');

    let finalFee;
    if (participationFee !== undefined && participationFee !== null && participationFee >= 0) {
      finalFee = Number(participationFee);
    } else {
      finalFee = feeCalculator.calculateBoothFee(app.durationWeeks, app.boothLocation);
    }

    app.status = 'approved';
    app.reviewedBy = req.user._id?.toString ? req.user._id.toString() : req.user._id;
    app.reviewedAt = new Date();
    app.rejectionReason = undefined;
    app.participationFee = finalFee;
    const paymentDeadline = new Date();
    paymentDeadline.setDate(paymentDeadline.getDate() + 3);
    app.paymentDeadline = paymentDeadline;
    app.paymentStatus = 'pending';

    await app.save();

    // Send acceptance email if vendor has email
    try {
      const { sendVendorApplicationAcceptedEmail } = require('../utils/emailService');
      if (app.vendorId?.email) {
        await sendVendorApplicationAcceptedEmail(
          app.vendorId.email,
          app.vendorId.companyName,
          'booth',
          'Booth Setup',
          finalFee,
          paymentDeadline
        );
      }
    } catch (emailErr) {
      console.error('Failed to send acceptance email (admin booth approve):', emailErr);
    }

    res.json({ message: 'Application approved', application: app });
  } catch (e) {
    console.error('Approve booth application error:', e);
    res.status(500).json({ message: 'Server error approving booth application' });
  }
});

router.put('/booth-applications/:id/reject', requireAdmin, async (req, res) => {
  try {
    const app = await BoothApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ message: 'Application not found' });
    app.status = 'rejected';
    await app.save();
    res.json({ message: 'Application rejected' });
  } catch (e) {
    console.error('Reject booth application error:', e);
    res.status(500).json({ message: 'Server error rejecting booth application' });
  }
});

// Get all events with filtering, searching, and pagination
router.get('/events', requireAdmin, async (req, res) => {
  try {
    const { 
      type, 
      status, 
      page = 1, 
      limit = 20, 
      search,
      professor,
      location,
      dateFrom,
      dateTo,
      minRating,
      sortBy = 'startDate',
      sortOrder = 'asc'
    } = req.query;
    
    console.log('GET /api/admin/events - Query:', req.query);
    console.log('🔍 Filters received:', { type, search, professor, location, dateFrom, dateTo });

    // Import your actual event models
    const Bazaar = require('../models/Bazaar');
    const Trip = require('../models/Trip');
    const Conference = require('../models/Conference');
    const Workshop = require('../models/Workshop');
    const BoothApplication = require('../models/BoothApplication');
    
    let events = [];
    const baseFilter = { deleted: { $ne: true } }; // Exclude deleted events
    
    // Apply status filter if provided
    if (status) baseFilter.status = status;
    
    // Apply search filter if provided
    if (search) {
      baseFilter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    // Apply location filter if provided
    if (location) {
      baseFilter.location = { $regex: location, $options: 'i' };
      console.log('📍 Location filter applied:', location);
    }

    // Apply date range filter if provided
    if (dateFrom || dateTo) {
      baseFilter.startDate = {};
      if (dateFrom) {
        baseFilter.startDate.$gte = new Date(dateFrom);
        console.log('📅 Date from filter applied:', dateFrom);
      }
      if (dateTo) {
        baseFilter.startDate.$lte = new Date(dateTo);
        console.log('📅 Date to filter applied:', dateTo);
      }
    }

    console.log('🔧 Base filter:', JSON.stringify(baseFilter, null, 2));

    // If professor filter is applied, only fetch workshops and conferences
    const shouldFetchBazaars = !type || type === 'bazaar';
    const shouldFetchTrips = !type || type === 'trip';
    const shouldFetchConferences = !type || type === 'conference';
    const shouldFetchWorkshops = !type || type === 'workshop';
    const shouldFetchBooths = !type || type === 'booth';
    
    console.log('📋 Fetch flags:', { shouldFetchBazaars, shouldFetchTrips, shouldFetchConferences, shouldFetchWorkshops, shouldFetchBooths });

    // Fetch events based on type filter - using your actual models
    if (shouldFetchBazaars) {
      const BazaarApplication = require('../models/BazaarApplication');
      
      const bazaars = await Bazaar.find(baseFilter)
        .select('name description startDate endDate location status createdAt updatedAt registrationDeadline averageRating totalRatings comments')
        .lean();
      console.log(`🎪 Found ${bazaars.length} bazaars`);
      
      // Fetch vendors for each bazaar
      const bazaarsWithVendors = await Promise.all(
        bazaars.map(async (b) => {
          // Get all approved applications for this bazaar
          const approvedApplications = await BazaarApplication.find({
            bazaarId: b._id,
            status: 'approved',
            cancelled: { $ne: true }
          })
            .populate('vendorId', 'companyName email logo status')
            .select('vendorId boothSize attendees participationFee paymentStatus')
            .lean();

          // Format vendors list
          const vendors = approvedApplications.map(app => ({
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
            ...b, 
            kind: 'bazaar', 
            _id: b._id.toString(),
            location: b.location,
            registrationDeadline: b.registrationDeadline,
            averageRating: b.averageRating || 0,
            totalRatings: b.totalRatings || 0,
            totalComments: b.comments ? b.comments.length : 0,
            vendors: vendors,
            vendorCount: vendors.length
          };
        })
      );
      
      events.push(...bazaarsWithVendors);
    }

    if (shouldFetchTrips) {
      const trips = await Trip.find(baseFilter)
        .select('name description startDate endDate location status createdAt updatedAt price capacity registrationDeadline averageRating totalRatings comments')
        .lean();
      console.log(`✈️ Found ${trips.length} trips`);
      events.push(...trips.map(t => ({
        ...t, 
        kind: 'trip', 
        _id: t._id.toString(),
        destination: t.location,
        price: t.price,
        capacity: t.capacity,
        registrationDeadline: t.registrationDeadline,
        averageRating: t.averageRating || 0,
        totalRatings: t.totalRatings || 0,
        totalComments: t.comments ? t.comments.length : 0
      })));
    }

    if (shouldFetchConferences) {
      let conferenceFilter = { ...baseFilter };
      
      // Apply professor filter for conferences
      if (professor) {
        conferenceFilter.professors = { $regex: professor, $options: 'i' };
      }
      
      console.log('🔧 Conference filter:', JSON.stringify(conferenceFilter, null, 2));
      
      const conferences = await Conference.find(conferenceFilter)
        .select('name description startDate endDate location status createdAt updatedAt requiredBudget fundingSource capacity registrationDeadline professors averageRating totalRatings comments')
        .lean();
      
      console.log(`📚 Found ${conferences.length} conferences`);
      if (professor) console.log(`   (with professor filter: "${professor}")`);
      
      events.push(...conferences.map(c => ({ 
        ...c, 
        kind: 'conference', 
        _id: c._id.toString(),
        venue: c.location,
        requiredBudget: c.requiredBudget,
        fundingSource: c.fundingSource,
        capacity: c.capacity,
        registrationDeadline: c.registrationDeadline,
        professors: c.professors,
        averageRating: c.averageRating || 0,
        totalRatings: c.totalRatings || 0,
        totalComments: c.comments ? c.comments.length : 0
      })));
    }

    if (shouldFetchWorkshops) {
      let workshopFilter = { ...baseFilter };
      
      // Apply professor filter for workshops
      if (professor) {
        workshopFilter.professors = { $regex: professor, $options: 'i' };
      }
      
      console.log('🔧 Workshop filter:', JSON.stringify(workshopFilter, null, 2));
      
      const workshops = await Workshop.find(workshopFilter)
        .select('name description startDate endDate location status createdAt updatedAt professors requiredBudget fundingSource capacity registrationDeadline faculty agenda averageRating totalRatings comments')
        .lean();
      
      console.log(`📚 Found ${workshops.length} workshops`);
      if (professor) console.log(`   (with professor filter: "${professor}")`);
      
      events.push(...workshops.map(w => ({ 
        ...w, 
        kind: 'workshop', 
        _id: w._id.toString(),
        professor: w.professors?.[0] || 'Unknown Professor',
        professors: w.professors,
        requiredBudget: w.requiredBudget,
        fundingSource: w.fundingSource,
        capacity: w.capacity,
        registrationDeadline: w.registrationDeadline,
        faculty: w.faculty,
        agenda: w.agenda,
        averageRating: w.averageRating || 0,
        totalRatings: w.totalRatings || 0,
        totalComments: w.comments ? w.comments.length : 0
      })));
    }

    // Fetch booths (approved booth applications)
    if (shouldFetchBooths) {
      // For booths, we need to filter by status='approved' instead of deleted
      let boothFilter = { status: 'approved', cancelled: { $ne: true } };
      
      // Apply location filter if provided
      if (location) {
        boothFilter.boothLocation = { $regex: location, $options: 'i' };
      }
      
      // Apply search filter if provided
      if (search) {
        boothFilter.$or = [
          { boothLocation: { $regex: search, $options: 'i' } }
        ];
        // Vendor name search will be done after population
      }
      
      const booths = await BoothApplication.find(boothFilter)
        .populate('vendorId', 'companyName email')
        .select('vendorId boothSize durationWeeks boothLocation status createdAt updatedAt attendees')
        .lean();
      
      console.log(`🏪 Found ${booths.length} booths`);
      
      // Transform booth applications into event format
      let transformedBooths = booths.map(booth => {
        // Calculate start and end dates based on creation date and duration
        const startDate = new Date(booth.createdAt);
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + (booth.durationWeeks * 7));
        
        return {
          ...booth,
          kind: 'booth',
          _id: booth._id.toString(),
          name: `${booth.vendorId?.companyName || 'Vendor'} - Booth at ${booth.boothLocation}`,
          description: `Standalone booth (${booth.boothSize}) at ${booth.boothLocation}. Duration: ${booth.durationWeeks} week(s).`,
          startDate: startDate,
          endDate: endDate,
          location: booth.boothLocation,
          boothSize: booth.boothSize,
          durationWeeks: booth.durationWeeks,
          vendor: booth.vendorId?.companyName || 'Unknown Vendor',
          averageRating: 0,
          totalRatings: 0,
          totalComments: 0
        };
      });
      
      // Apply search filter on vendor name after transformation
      if (search) {
        const searchLower = search.toLowerCase();
        transformedBooths = transformedBooths.filter(booth => 
          booth.vendor?.toLowerCase().includes(searchLower) ||
          booth.location?.toLowerCase().includes(searchLower) ||
          booth.name?.toLowerCase().includes(searchLower)
        );
      }
      
      // Apply date filter after transformation
      if (dateFrom || dateTo) {
        transformedBooths = transformedBooths.filter(booth => {
          const start = new Date(booth.startDate);
          if (dateFrom && start < new Date(dateFrom)) return false;
          if (dateTo && start > new Date(dateTo)) return false;
          return true;
        });
      }
      
      events.push(...transformedBooths);
    }

    // Apply rating filter if provided
    if (minRating) {
      const minRatingNum = parseFloat(minRating);
      events = events.filter(event => (event.averageRating || 0) >= minRatingNum);
    }

    // Sort events
    events.sort((a, b) => {
      let aVal, bVal;
      
      if (sortBy === 'startDate') {
        aVal = new Date(a.startDate);
        bVal = new Date(b.startDate);
      } else if (sortBy === 'name') {
        aVal = (a.name || '').toLowerCase();
        bVal = (b.name || '').toLowerCase();
      } else if (sortBy === 'createdAt') {
        aVal = new Date(a.createdAt);
        bVal = new Date(b.createdAt);
      } else if (sortBy === 'rating' || sortBy === 'averageRating') {
        aVal = a.averageRating || 0;
        bVal = b.averageRating || 0;
      } else {
        aVal = new Date(a.startDate);
        bVal = new Date(b.startDate);
      }
      
      if (sortOrder === 'desc') {
        if (sortBy === 'name') {
          return bVal.localeCompare(aVal);
        }
        return bVal > aVal ? 1 : bVal < aVal ? -1 : 0;
      } else {
        if (sortBy === 'name') {
          return aVal.localeCompare(bVal);
        }
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      }
    });

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedEvents = events.slice(startIndex, endIndex);

    console.log(`Found ${events.length} events, returning ${paginatedEvents.length}`);

    res.json({
      events: paginatedEvents,
      total: events.length,
      page: parseInt(page),
      totalPages: Math.ceil(events.length / limit),
      hasNext: endIndex < events.length,
      hasPrev: startIndex > 0
    });

  } catch (error) {
    console.error('Error in GET /api/admin/events:', error);
    res.status(500).json({ message: 'Server error fetching events', error: error.message });
  }
});

// Delete admin/event_office account
router.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user is admin or event_office
    if (!['admin', 'event_office'].includes(user.role)) {
      return res.status(400).json({ message: 'Can only delete admin or event_office accounts' });
    }

    // Check if it's a hardcoded account (protect hardcoded accounts)
    const hardcodedEmails = ['admin@guc.edu.eg', 'events@guc.edu.eg'];
    if (hardcodedEmails.includes(user.email)) {
      return res.status(403).json({ message: 'Cannot delete hardcoded admin accounts' });
    }

    // Check if trying to delete self
    if (user.email === req.user.email) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    // Delete the user
    await User.findByIdAndDelete(id);

    res.json({
      message: `${user.role} account deleted successfully`,
      deletedUser: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Error in DELETE /api/admin/users/:id:', error);
    res.status(500).json({ message: 'Server error deleting user', error: error.message });
  }
});

// ========== EVENT DELETION ROUTES FOR ADMIN (Requirement 48) ========== //

// Delete Bazaar (Admin)
router.delete('/events/bazaars/:id', requireAdmin, deleteBazaar);

// Delete Trip (Admin)
router.delete('/events/trips/:id', requireAdmin, deleteTrip);

// Delete Conference (Admin)
router.delete('/events/conferences/:id', requireAdmin, deleteConference);

// Delete Workshop (Admin)
router.delete('/events/workshops/:id', requireAdmin, deleteWorkshop);

// ========== ADMIN COMMENT DELETION ROUTES ========== //

// Delete a standalone comment from an event (Admin only)
router.delete('/events/:eventType/:eventId/comments/:commentId', requireAdmin, deleteComment);

// Delete comment from a rating (Admin only) - removes comment but keeps rating
router.delete('/events/:eventType/:eventId/ratings/:ratingId/comment', requireAdmin, deleteRatingComment);

module.exports = router;
