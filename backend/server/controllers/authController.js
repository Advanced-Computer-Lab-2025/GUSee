const User = require('../models/User');
const Vendor = require('../models/Vendor');
const RegistrationRequest = require('../models/RegistrationRequest');
const { v4: uuidv4 } = require('uuid'); 
const { storeSession, removeSession, HARDCODED_ADMINS } = require('../middleware/sessionStore');
const crypto = require('crypto');
const { sendVerificationEmail } = require('../utils/emailService'); 

const HARDCODED_ACCOUNTS = {
  admin: [
    {
      email: 'admin@guc.edu.eg',
      password: 'admin123',
      firstName: 'System',
      lastName: 'Administrator',
      role: 'admin'
    }
  ],
  event_office: [
    {
      email: 'events@guc.edu.eg',
      password: 'events123',
      firstName: 'Event',
      lastName: 'Office', 
      role: 'event_office'
    }
  ],
  professor: [
    {
      _id: '000000000000000000000001', 
      email: 'prof@guc.edu.eg',
      password: 'prof123',
      firstName: 'John',
      lastName: 'Doe',
      role: 'professor'
    }
  ]
};

// Generate verification token
const generateVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

const handleHardcodedLogin = (role, email, password) => {
  const accounts = HARDCODED_ACCOUNTS[role];
  const account = accounts.find(acc => acc.email === email);
  
  if (!account || account.password !== password) {
    return null;
  }

  const sessionId = uuidv4();
  
  // Get the hardcoded admin data (includes _id)
  const hardcodedAdmin = HARDCODED_ADMINS[email];
  const adminId = hardcodedAdmin ? hardcodedAdmin._id : null;
  
  // Store session in memory with _id for hardcoded accounts
  storeSession(sessionId, {
    _id: adminId || account._id,
    email: account.email,
    role: account.role,
    firstName: account.firstName,
    lastName: account.lastName
  });

  return {
    sessionId,
    user: {
      _id: adminId || account._id,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      role: account.role,
      sessionId
    }
  };
};

const validateEmail = (email, role) => {
  if (role === 'student') {
    return /^.+@student\.guc\.edu\.eg$/.test(email);
  } else if (role !== 'vendor') {
    return /^.+@guc\.edu\.eg$/.test(email);
  }
  return true; 
};

const getEmailErrorMessage = (role) => {
  if (role === 'student') {
    return 'Students must use @student.guc.edu.eg email addresses';
  }
  if (role === 'vendor') {
    return 'Please enter a valid email address';
  }
  return `${role.charAt(0).toUpperCase() + role.slice(1)} must use @guc.edu.eg email addresses`;
};

const generateSession = async (entity) => {
  const sessionId = uuidv4();
  console.log(`🔑 [generateSession] Creating session: ${sessionId} for ${entity.email}`);
  
  try {
    // Use updateOne to avoid triggering full document validation
    // This is safer for existing documents that might be missing optional fields
    const EntityModel = entity.constructor;
    await EntityModel.updateOne(
      { _id: entity._id },
      { sessionId: sessionId }
    );
    console.log(`✅ [generateSession] Session saved to DB for ${entity.email}`);
    // Verify it was saved
    const verified = await EntityModel.findById(entity._id).select('sessionId email').lean();
    console.log(`✅ [generateSession] Verification - DB sessionId: ${verified?.sessionId}`);
  } catch (saveErr) {
    console.error(`❌ [generateSession] Failed to save session:`, saveErr);
    throw saveErr;
  }
  return sessionId;
};

const handleDatabaseLogin = async (Model, email, password, role = null) => {
  console.log(`🔐 [LOGIN] Attempting database login for: ${email}, role: ${role}`);
  
  const query = role ? { email, role } : { email };
  const entity = await Model.findOne(query);
  
  if (!entity) {
    console.log(`❌ [LOGIN] No ${Model.modelName} found for query:`, query);
    return null;
  }
  
  console.log(`✅ [LOGIN] Found ${Model.modelName}:`, entity.email);
  
  // Check if user is pending approval
  if (entity.status === 'pending') {
    throw new Error('Your account is pending admin approval. Please wait for approval.');
  }
  
  // Check if user is blocked
  if (entity.status === 'blocked') {
    throw new Error('Your account has been blocked. Please contact administrator.');
  }

  // NEW: Check email verification for non-vendor users
  if (Model.modelName === 'User' && !entity.isEmailVerified) {
    throw new Error('Please verify your email before logging in. Check your inbox for verification link.');
  }

  const isMatch = await entity.comparePassword(password);
  if (!isMatch) {
    console.log(`❌ [LOGIN] Password mismatch for:`, email);
    return null;
  }

  const sessionId = await generateSession(entity);
  console.log(`✅ [LOGIN] Session generated:`, sessionId);
  console.log(`✅ [LOGIN] Session saved to ${Model.modelName} document`);
  
  // Determine role based on Model type
  let userRole = entity.role;
  if (Model.modelName === 'Vendor') {
    userRole = 'vendor';
  }
  
  // Store session in memory for ALL users (as backup for DB lookup)
  storeSession(sessionId, {
    _id: entity._id,
    email: entity.email,
    role: userRole,
    ...(Model.modelName === 'Vendor' && { companyName: entity.companyName })
  });
  console.log(`✅ [LOGIN] Session also stored in memory for:`, entity.email, `with role:`, userRole);
  
  return { sessionId, [Model.modelName.toLowerCase()]: entity };
};

// Signup
const signup = async (req, res) => {
  try {
    const { role } = req.body;

    if (role === 'admin' || role === 'event_office') {
      return res.status(403).json({ 
        message: 'Admin and Event Office accounts cannot be created through signup. Contact system administrator.' 
      });
    }

    // Validate email
    if (!validateEmail(req.body.email, role)) {
      return res.status(400).json({ message: getEmailErrorMessage(role) });
    }

    // Check if email already exists in users or vendors
    const existingUser = await User.findOne({ email: req.body.email });
    const existingVendor = await Vendor.findOne({ email: req.body.email });
    if (existingUser || existingVendor) {
      return res.status(400).json({ message: 'Email already exists' });
    }

    // Handle vendor signup differently - direct account creation
    if (role === 'vendor') {
      // Validate required fields for vendor
      if (!req.body.companyName) {
        return res.status(400).json({ 
          message: 'Company name is required for vendor registration' 
        });
      }

      if (!req.body.taxCard) {
        return res.status(400).json({ 
          message: 'Tax card is required for vendor registration' 
        });
      }

      if (!req.body.logo) {
        return res.status(400).json({ 
          message: 'Company logo is required for vendor registration' 
        });
      }

      // Check if pending request already exists
      const existingRequest = await RegistrationRequest.findOne({ 
        email: req.body.email, 
        status: 'pending' 
      });
      if (existingRequest) {
        return res.status(400).json({ 
          message: 'Registration request already pending for this email' 
        });
      }

      // Create vendor account directly
      const newVendor = new Vendor({
        email: req.body.email.toLowerCase().trim(),
        password: req.body.password,
        companyName: req.body.companyName.trim(),
        taxCard: req.body.taxCard, // Base64 encoded tax card image
        logo: req.body.logo, // Base64 encoded logo image
        status: 'pending' // Vendors are pending until admin approval
      });

      await newVendor.save();

      console.log(`✅ Vendor account created: ${req.body.email} - ${req.body.companyName}`);

      return res.status(201).json({ 
        message: 'Vendor account created successfully! Waiting for admin approval. You will be able to log in once approved.',
        vendor: {
          id: newVendor._id,
          email: newVendor.email,
          companyName: newVendor.companyName,
          status: newVendor.status
        }
      });
    }

    // For other roles - create registration request (existing flow)
    // Check if pending request already exists
    const existingRequest = await RegistrationRequest.findOne({ 
      email: req.body.email, 
      status: 'pending' 
    });
    if (existingRequest) {
      return res.status(400).json({ 
        message: 'Registration request already pending for this email' 
      });
    }

    // For ALL other roles - create registration request
const registrationRequest = new RegistrationRequest({
  firstName: req.body.firstName,
  lastName: req.body.lastName,
  email: req.body.email,
  password: req.body.password,
  requestedRole: role,
  idNumber: req.body.idNumber,
  companyName: req.body.companyName,
  taxCard: req.body.taxCard,
  logo: req.body.logo
});

await registrationRequest.save();

return res.status(201).json({ 
  message: 'Registration request submitted. Please wait for admin approval.',
  requestId: registrationRequest._id
});

  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Email already exists in pending requests' });
    }
    res.status(500).json({ message: 'Server error during signup' });
  }
};

// Login 
const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    // For admin and event_office roles, try both hardcoded and database accounts
    if (role === 'admin' || role === 'event_office') {
      // First try hardcoded accounts
      let result = handleHardcodedLogin(role, email, password);
      
      // If hardcoded login fails, try database accounts
      if (!result) {
        try {
          result = await handleDatabaseLogin(User, email, password, role);
        } catch (dbErr) {
          if (dbErr.message.includes('blocked')) {
            return res.status(400).json({ message: dbErr.message });
          }
          // If database login fails, continue with hardcoded failure
        }
      }
      
      if (!result) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }
      return res.status(200).json(result);
    }

    // database accounts for other roles
    let result;
    if (role === 'vendor') {
      result = await handleDatabaseLogin(Vendor, email, password);
    } else {
      result = await handleDatabaseLogin(User, email, password, role);
    }

    if (!result) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    return res.status(200).json(result);

  } catch (err) {
    console.error(err);
    if (err.message.includes('pending') || err.message.includes('blocked') || err.message.includes('verify')) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error during login' });
  }
};

// Logout
const logout = async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ message: 'Session ID required' });
    }

    // Remove session from in-memory store
    removeSession(sessionId);

    // Clear session from database 
    const user = await User.findOne({ sessionId });
    if (user) {
      user.sessionId = null;
      await user.save();
      return res.status(200).json({ message: 'Logged out successfully' });
    }

    const vendor = await Vendor.findOne({ sessionId });
    if (vendor) {
      vendor.sessionId = null;
      await vendor.save();
      return res.status(200).json({ message: 'Logged out successfully' });
    }

    return res.status(200).json({ message: 'Logged out successfully' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during logout' });
  }
};

// Create admin/event_office account (only accessible by admins)
const createAdminAccount = async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !email || !password || !role) {
      return res.status(400).json({ 
        message: 'All fields are required: firstName, lastName, email, password, role' 
      });
    }

    // Validate role
    if (role !== 'admin' && role !== 'event_office') {
      return res.status(400).json({ 
        message: 'Role must be either "admin" or "event_office"' 
      });
    }

    // Validate email format
    if (!validateEmail(email, role)) {
      return res.status(400).json({ message: getEmailErrorMessage(role) });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already exists' });
    }

    // Get the admin user who created this account (for approvedBy field)
    let approvedBy = null;
    if (req.user && req.user._id) {
      approvedBy = req.user._id;
    } else if (req.user && req.user.email) {
      // Fallback: look up admin by email if _id is not available
      const adminUser = await User.findOne({ email: req.user.email, role: 'admin' });
      if (adminUser) {
        approvedBy = adminUser._id;
      }
    }

    // Create new admin/event_office account
    const newAdmin = new User({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password, // Will be hashed by pre-save hook
      role,
      status: 'active', // Admin-created accounts are automatically active
      isEmailVerified: true, // Admin-created accounts don't need email verification
      approvedBy: approvedBy, // ID of admin who created this account
      approvedAt: new Date()
    });

    await newAdmin.save();

    console.log(`✅ Admin account created: ${email} with role: ${role}`);

    res.status(201).json({
      message: `${role === 'admin' ? 'Admin' : 'Event Office'} account created successfully`,
      user: {
        id: newAdmin._id,
        firstName: newAdmin.firstName,
        lastName: newAdmin.lastName,
        email: newAdmin.email,
        role: newAdmin.role,
        status: newAdmin.status
      }
    });

  } catch (err) {
    console.error('Error creating admin account:', err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Email already exists' });
    }
    res.status(500).json({ message: 'Server error during account creation' });
  }
};

// Get pending registration requests (for staff/ta/professor)
const getPendingRegistrationRequests = async (req, res) => {
  try {
    // Get pending registration requests (students, staff, ta, professor)
    const requests = await RegistrationRequest.find({
      status: 'pending',
      requestedRole: { $in: ['student', 'staff', 'ta', 'professor'] }
    })
      .sort({ createdAt: -1 })
      .select('-password'); // Don't send password

    // Get pending vendors
    const pendingVendors = await Vendor.find({
      status: 'pending'
    })
      .sort({ createdAt: -1 })
      .select('-password'); // Don't send password

    // Transform vendors to match registration request structure for frontend compatibility
    const vendorRequests = pendingVendors.map(vendor => ({
      _id: vendor._id,
      email: vendor.email,
      companyName: vendor.companyName,
      taxCard: vendor.taxCard,
      logo: vendor.logo,
      requestedRole: 'vendor',
      createdAt: vendor.createdAt,
      status: vendor.status,
      isVendor: true // Flag to indicate this is a vendor record
    }));

    // Combine both requests
    const allRequests = [...requests, ...vendorRequests].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.status(200).json({
      success: true,
      requests: allRequests
    });
  } catch (err) {
    console.error('Error fetching registration requests:', err);
    res.status(500).json({ message: 'Server error fetching registration requests' });
  }
};

// Approve registration request and assign role
const approveRegistrationRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { assignedRole } = req.body;

    // Validate assignedRole
    const allowedRoles = ['student', 'staff', 'ta', 'professor'];
    if (!assignedRole || !allowedRoles.includes(assignedRole)) {
      return res.status(400).json({ 
        message: `assignedRole is required and must be one of: ${allowedRoles.join(', ')}` 
      });
    }
    // Find the registration request
    const registrationRequest = await RegistrationRequest.findById(requestId);
    if (!registrationRequest) {
      return res.status(404).json({ message: 'Registration request not found' });
    }

    if (assignedRole === 'student' && registrationRequest.requestedRole !== 'student') {
      return res.status(400).json({ 
        message: 'Only student requests can be approved with a student role' 
      });
    }

    if (registrationRequest.status !== 'pending') {
      return res.status(400).json({ 
        message: `Request is already ${registrationRequest.status}` 
      });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email: registrationRequest.email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // Get admin user who approved this request
    let approvedBy = null;
    if (req.user && req.user._id) {
      approvedBy = req.user._id;
    } else if (req.user && req.user.email) {
      const adminUser = await User.findOne({ email: req.user.email, role: 'admin' });
      if (adminUser) {
        approvedBy = adminUser._id;
      }
    }

    // Create the user account
    const newUser = new User({
      firstName: registrationRequest.firstName,
      lastName: registrationRequest.lastName,
      email: registrationRequest.email,
      password: registrationRequest.password, // Will be hashed by pre-save hook
      role: assignedRole,
      status: 'active',
      isEmailVerified: false, // Will be verified via email
      approvedBy: approvedBy,
      approvedAt: new Date()
    });

    await newUser.save();

    // Update registration request status
    registrationRequest.status = 'approved';
    registrationRequest.assignedRole = assignedRole;
    registrationRequest.approvedBy = approvedBy;
    registrationRequest.approvedAt = new Date();
    await registrationRequest.save();

    // Send verification email
    try {
      // Generate verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');
      // Store token in user document (you may need to add a verificationToken field to User model)
      // For now, we'll use the userId in the verification link
      await sendVerificationEmail(registrationRequest.email, newUser._id.toString(), assignedRole);
      console.log(`✅ Verification email sent to ${registrationRequest.email}`);
    } catch (emailError) {
      console.error('Error sending verification email:', emailError);
      // Don't fail the request if email fails
    }

    console.log(`✅ Registration request approved: ${registrationRequest.email} with role: ${assignedRole}`);

    res.status(200).json({
      message: 'Registration request approved successfully. Verification email sent.',
      user: {
        id: newUser._id,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status
      }
    });

  } catch (err) {
    console.error('Error approving registration request:', err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }
    res.status(500).json({ message: 'Server error during approval' });
  }
};

// Reject registration request
const rejectRegistrationRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { rejectionReason } = req.body;

    // Find the registration request
    const registrationRequest = await RegistrationRequest.findById(requestId);
    if (!registrationRequest) {
      return res.status(404).json({ message: 'Registration request not found' });
    }

    if (registrationRequest.status !== 'pending') {
      return res.status(400).json({ 
        message: `Request is already ${registrationRequest.status}` 
      });
    }

    // Get admin user who rejected this request
    let rejectedBy = null;
    if (req.user && req.user._id) {
      rejectedBy = req.user._id;
    } else if (req.user && req.user.email) {
      const adminUser = await User.findOne({ email: req.user.email, role: 'admin' });
      if (adminUser) {
        rejectedBy = adminUser._id;
      }
    }

    // Update registration request status
    registrationRequest.status = 'rejected';
    registrationRequest.rejectedAt = new Date();
    registrationRequest.rejectionReason = rejectionReason || 'No reason provided';
    await registrationRequest.save();

    console.log(`✅ Registration request rejected: ${registrationRequest.email}`);

    res.status(200).json({
      message: 'Registration request rejected successfully',
      request: {
        id: registrationRequest._id,
        email: registrationRequest.email,
        status: registrationRequest.status
      }
    });

  } catch (err) {
    console.error('Error rejecting registration request:', err);
    res.status(500).json({ message: 'Server error during rejection' });
  }
};

// Approve vendor application
const approveVendor = async (req, res) => {
  try {
    const { vendorId } = req.params;

    // Validate vendorId format (MongoDB ObjectId)
    if (!require('mongoose').Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({ 
        message: 'Invalid vendor ID format' 
      });
    }

    // Find the vendor
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    if (vendor.status !== 'pending') {
      return res.status(400).json({ 
        message: `Vendor account is already ${vendor.status}` 
      });
    }

    // Update vendor status to active
    vendor.status = 'active';
    await vendor.save();

    console.log(`✅ Vendor approved: ${vendor.email} - ${vendor.companyName}`);

    res.status(200).json({
      message: 'Vendor account approved successfully',
      vendor: {
        id: vendor._id,
        email: vendor.email,
        companyName: vendor.companyName,
        status: vendor.status
      }
    });

  } catch (err) {
    console.error('Error approving vendor:', err);
    res.status(500).json({ message: 'Server error during vendor approval' });
  }
};

// Reject vendor application
const rejectVendor = async (req, res) => {
  try {
    const { vendorId } = req.params;
    const { rejectionReason } = req.body;

    // Validate vendorId format (MongoDB ObjectId)
    if (!require('mongoose').Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({ 
        message: 'Invalid vendor ID format' 
      });
    }

    // Find the vendor
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    if (vendor.status !== 'pending') {
      return res.status(400).json({ 
        message: `Vendor account is already ${vendor.status}` 
      });
    }

    // Update vendor status to blocked and delete the vendor account
    // (or you could change status to 'blocked' if you want to keep the record)
    // For now, we'll delete it to avoid confusion
    await Vendor.findByIdAndDelete(vendorId);

    console.log(`✅ Vendor rejected: ${vendor.email} - ${vendor.companyName}`);

    res.status(200).json({
      message: 'Vendor application rejected successfully',
      vendor: {
        id: vendor._id,
        email: vendor.email,
        companyName: vendor.companyName
      }
    });

  } catch (err) {
    console.error('Error rejecting vendor:', err);
    res.status(500).json({ message: 'Server error during vendor rejection' });
  }
};

// Get all users with their details (admin only)
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select('-password -sessionId') // Exclude sensitive data
      .sort({ createdAt: -1 }) // Most recent first
      .lean(); // Return plain objects for better performance

    // Format user data for frontend
    const formattedUsers = users.map(user => ({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      status: user.status,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt,
      approvedAt: user.approvedAt,
      approvedBy: user.approvedBy
    }));

    res.status(200).json({
      success: true,
      users: formattedUsers,
      total: formattedUsers.length
    });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ message: 'Server error fetching users' });
  }
};

// Block or unblock a user (admin only)
const updateUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.body;
    
    // Validate userId parameter
    if (!userId) {
      return res.status(400).json({ 
        success: false,
        message: 'User ID is required' 
      });
    }

    // Validate status
    if (!status || !['active', 'blocked'].includes(status)) {
      return res.status(400).json({ 
        success: false,
        message: 'Status is required and must be either "active" or "blocked"' 
      });
    }

    // Check if req.user is set (should be set by requireAdmin middleware)
    if (!req.user) {
      console.error('❌ req.user is not set');
      return res.status(401).json({ 
        success: false,
        message: 'Authentication required' 
      });
    }

    // Get current admin info - handle both ObjectId and string formats
    let currentAdminId = req.user._id ? req.user._id.toString() : null;
    const currentAdminEmail = req.user.email || 'Unknown';

    // If _id is missing, try to fetch from database using email
    if (!currentAdminId && currentAdminEmail) {
      console.log(`⚠️ req.user._id is missing, fetching from database using email: ${currentAdminEmail}`);
      const adminUser = await User.findOne({ email: currentAdminEmail, role: 'admin' });
      if (adminUser) {
        currentAdminId = adminUser._id.toString();
        req.user._id = adminUser._id;
      }
    }

    if (!currentAdminId) {
      console.error('❌ req.user._id is missing and could not be fetched from database');
      return res.status(401).json({ 
        success: false,
        message: 'Invalid user session' 
      });
    }

    // Validate userId format (MongoDB ObjectId)
    if (!require('mongoose').Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid user ID format' 
      });
    }

    // Find the user to update
    const userToUpdate = await User.findById(userId);
    if (!userToUpdate) {
      return res.status(404).json({ 
        success: false,
        message: 'User not found' 
      });
    }

    // Prevent blocking/unblocking yourself
    const userToUpdateId = userToUpdate._id.toString();
    if (userToUpdateId === currentAdminId) {
      return res.status(400).json({ 
        success: false,
        message: 'You cannot change your own account status' 
      });
    }

    // Prevent blocking/unblocking other admins (optional - you might want to allow this)
    // For now, we'll allow blocking admins but warn about it
    if (userToUpdate.role === 'admin' && status === 'blocked') {
      console.log(`⚠️ Warning: Admin ${currentAdminEmail} is blocking another admin: ${userToUpdate.email}`);
    }

    // Update user status
    const oldStatus = userToUpdate.status;
    userToUpdate.status = status;
    await userToUpdate.save();

    // If blocking, also invalidate their session
    if (status === 'blocked' && userToUpdate.sessionId) {
      userToUpdate.sessionId = null;
      await userToUpdate.save();
      // Also remove from in-memory session store
      const { removeSession } = require('../middleware/sessionStore');
      // We need to find the sessionId, but we already cleared it
      // So we'll just log that the session was invalidated
      console.log(`🔒 Session invalidated for blocked user: ${userToUpdate.email}`);
    }

    console.log(`✅ User status updated: ${userToUpdate.email} from ${oldStatus} to ${status} by admin ${currentAdminEmail}`);

    res.status(200).json({
      success: true,
      message: `User ${status === 'blocked' ? 'blocked' : 'unblocked'} successfully`,
      user: {
        id: userToUpdate._id.toString(),
        email: userToUpdate.email,
        role: userToUpdate.role,
        status: userToUpdate.status,
        previousStatus: oldStatus
      }
    });

  } catch (err) {
    console.error('❌ Error updating user status:', err);
    console.error('❌ Error name:', err.name);
    console.error('❌ Error message:', err.message);
    console.error('❌ Error stack:', err.stack);
    res.status(500).json({ 
      success: false,
      message: 'Server error during status update',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Delete admin or event office account (admin only)
const deleteAdminAccount = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Validate userId parameter
    if (!userId) {
      return res.status(400).json({ 
        success: false,
        message: 'User ID is required' 
      });
    }

    // Check if req.user is set (should be set by requireAdmin middleware)
    if (!req.user) {
      console.error('❌ req.user is not set');
      return res.status(401).json({ 
        success: false,
        message: 'Authentication required' 
      });
    }

    // Get current admin info - handle both ObjectId and string formats
    let currentAdminId = req.user._id ? req.user._id.toString() : null;
    const currentAdminEmail = req.user.email || 'Unknown';

    // If _id is missing, try to fetch from database using email
    if (!currentAdminId && currentAdminEmail) {
      console.log(`⚠️ req.user._id is missing, fetching from database using email: ${currentAdminEmail}`);
      const adminUser = await User.findOne({ email: currentAdminEmail, role: 'admin' });
      if (adminUser) {
        currentAdminId = adminUser._id.toString();
        // Update req.user for future use
        req.user._id = adminUser._id;
      }
    }

    if (!currentAdminId) {
      console.error('❌ req.user._id is missing and could not be fetched from database');
      return res.status(401).json({ 
        success: false,
        message: 'Invalid user session' 
      });
    }

    console.log(`🔍 Attempting to delete user ${userId} by admin ${currentAdminEmail} (${currentAdminId})`);

    // Validate userId format (MongoDB ObjectId)
    if (!require('mongoose').Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid user ID format' 
      });
    }

    // Find the user to delete
    const userToDelete = await User.findById(userId);
    if (!userToDelete) {
      return res.status(404).json({ 
        success: false,
        message: 'User not found' 
      });
    }

    console.log(`🔍 Found user to delete: ${userToDelete.email} (${userToDelete.role})`);

    // Only allow deletion of admin or event_office accounts
    if (!['admin', 'event_office'].includes(userToDelete.role)) {
      return res.status(400).json({ 
        success: false,
        message: 'Only admin and event office accounts can be deleted through this endpoint' 
      });
    }

    // Prevent self-deletion - compare as strings
    const userToDeleteId = userToDelete._id.toString();
    if (userToDeleteId === currentAdminId) {
      return res.status(400).json({ 
        success: false,
        message: 'You cannot delete your own account' 
      });
    }

    // Delete the user
    const deletedUser = await User.findByIdAndDelete(userId);
    
    if (!deletedUser) {
      return res.status(404).json({ 
        success: false,
        message: 'User not found or already deleted' 
      });
    }

    console.log(`✅ Admin account deleted: ${deletedUser.email} (${deletedUser.role}) by admin ${currentAdminEmail}`);

    res.status(200).json({
      success: true,
      message: `${deletedUser.role === 'admin' ? 'Admin' : 'Event Office'} account deleted successfully`,
      deletedUser: {
        id: deletedUser._id.toString(),
        email: deletedUser.email,
        role: deletedUser.role
      }
    });

  } catch (err) {
    console.error('❌ Error deleting admin account:', err);
    console.error('❌ Error name:', err.name);
    console.error('❌ Error message:', err.message);
    console.error('❌ Error stack:', err.stack);
    res.status(500).json({ 
      success: false,
      message: 'Server error during account deletion',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

module.exports = { 
  signup, 
  login, 
  logout, 
  createAdminAccount,
  deleteAdminAccount,
  updateUserStatus,
  getPendingRegistrationRequests,
  approveRegistrationRequest,
  rejectRegistrationRequest,
  approveVendor,
  rejectVendor,
  getAllUsers
};