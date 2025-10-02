const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { v4: uuidv4 } = require('uuid'); 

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
  ]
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
  entity.sessionId = sessionId;
  await entity.save();
  return sessionId;
};

const handleHardcodedLogin = (role, email, password) => {
  const accounts = HARDCODED_ACCOUNTS[role];
  const account = accounts.find(acc => acc.email === email);
  
  if (!account || account.password !== password) {
    return null;
  }

  const sessionId = uuidv4();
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

const handleDatabaseLogin = async (Model, email, password, role = null) => {
  const query = role ? { email, role } : { email };
  const entity = await Model.findOne(query);
  
  if (!entity) return null;
  
  const isMatch = await entity.comparePassword(password);
  if (!isMatch) return null;

  const sessionId = await generateSession(entity);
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

    const existing = role === 'vendor' 
      ? await Vendor.findOne({ email: req.body.email })
      : await User.findOne({ email: req.body.email });
    
    if (existing) {
      return res.status(400).json({ message: 'Email already exists' });
    }

    const entity = role === 'vendor' 
      ? new Vendor(req.body)
      : new User(req.body);
    
    await entity.save();

    // Generate session
    const sessionId = await generateSession(entity);
    
    return res.status(201).json({ 
      sessionId, 
      [role === 'vendor' ? 'vendor' : 'user']: entity 
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during signup' });
  }
};

// Login
const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;

    // hardcoded accounts
    if (role === 'admin' || role === 'event_office') {
      const result = handleHardcodedLogin(role, email, password);
      if (!result) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }
      return res.status(200).json(result);
    }

    // database accounts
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