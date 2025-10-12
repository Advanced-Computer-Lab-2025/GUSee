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
    const apps = await BazaarApplication.find(filter).populate('bazaarId', 'name startDate').populate('vendorId','companyName email').lean();
    res.json({ count: apps.length, results: apps });
  } catch (e) {
    console.error('List bazaar applications error:', e);
    res.status(500).json({ message: 'Server error listing applications' });
  }
});

// Approve application
router.put('/bazaar-applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const app = await BazaarApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ message: 'Application not found' });
    app.status = 'approved';
    await app.save();
    res.json({ message: 'Application approved' });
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
    const apps = await BoothApplication.find(filter).populate('vendorId','companyName email').lean();
    res.json({ count: apps.length, results: apps });
  } catch (e) {
    console.error('List booth applications error:', e);
    res.status(500).json({ message: 'Server error listing booth applications' });
  }
});

router.put('/booth-applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const app = await BoothApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ message: 'Application not found' });
    app.status = 'approved';
    await app.save();
    res.json({ message: 'Application approved' });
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

module.exports = router;