const User = require('../models/User');
const Vendor = require('../models/Vendor');
const RegistrationRequest = require('../models/RegistrationRequest');
const { v4: uuidv4 } = require('uuid'); 
const { storeSession, removeSession } = require('../middleware/sessionStore');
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
  
  // Store session in memory
  storeSession(sessionId, {
    email: account.email,
    role: account.role
  });

  return {
    sessionId,
    user: {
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
  return `${role.charAt(0).toUpperCase() + role.slice(1)} must use @guc.edu.eg email addresses`;
};

const generateSession = async (entity) => {
  const sessionId = uuidv4();
  console.log(`🔑 [generateSession] Creating session: ${sessionId} for ${entity.email}`);
  entity.sessionId = sessionId;
  try {
    await entity.save();
    console.log(`✅ [generateSession] Session saved to DB for ${entity.email}`);
    // Verify it was saved
    const EntityModel = entity.constructor;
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
  
  // Store session in memory for ALL users (as backup for DB lookup)
  storeSession(sessionId, {
    email: entity.email,
    role: entity.role
  });
  console.log(`✅ [LOGIN] Session also stored in memory for:`, entity.email);
  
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

    // For ALL roles including student - create registration request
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

// Requirement 74: Notify Events Office/Admin about pending vendor registration request
if (role === 'vendor') {
  try {
    const notificationController = require('./notificationController');
    const eventOfficeAndAdmin = await User.find({
      role: { $in: ['event_office', 'admin'] },
      status: 'active'
    }).select('_id');
    
    if (eventOfficeAndAdmin.length > 0) {
      const userIds = eventOfficeAndAdmin.map(user => user._id);
      await notificationController.createNotificationsForUsers(
        userIds,
        'vendor_request_pending',
        'New Vendor Registration Request',
        `A new vendor registration request has been submitted by "${req.body.companyName || req.body.email}"`,
        'vendorRequest',
        registrationRequest._id.toString(),
        { companyName: req.body.companyName, email: req.body.email }
      );
    }
  } catch (notifError) {
    console.error('Error sending vendor registration notification:', notifError);
    // Don't fail the request if notification fails
  }
}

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

module.exports = { signup, login, logout };