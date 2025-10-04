const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const User = require('../models/User');

// Simple middleware to verify Event Office role
const verifyEventOffice = async (req, res, next) => {
  try {
    const sessionId = req.body.sessionId || req.headers['session-id'];
    
    if (!sessionId) {
      return res.status(401).json({ message: 'Session ID required' });
    }

    // For now, let's use the hardcoded event office account
    // In a real app, you'd verify against the database
    const hardcodedEventOffice = {
      _id: 'event-office-placeholder-id',
      email: 'events@guc.edu.eg',
      role: 'event_office'
    };

    // Check if it's the hardcoded event office account
    if (sessionId) { // For now, accept any session ID for testing
      req.user = hardcodedEventOffice;
      return next();
    }

    // If we get here, authentication failed
    return res.status(403).json({ message: 'Access denied. Event Office role required.' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during authorization' });
  }
};

// Create Bazaar (Requirement 31)
const createBazaar = async (req, res) => {
  try {
    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    console.log('Creating bazaar with data:', req.body);

    // Validate required fields
    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Create the bazaar
    const bazaar = new Bazaar({
      name,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location,
      description,
      registrationDeadline: new Date(registrationDeadline),
      createdBy: req.user._id // Using placeholder ID for now
    });

    await bazaar.save();

    console.log('Bazaar created successfully:', bazaar);

    res.status(201).json({
      message: 'Bazaar created successfully',
      bazaar
    });

  } catch (err) {
    console.error('Error creating bazaar:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Invalid data provided' });
    }
    res.status(500).json({ message: 'Server error creating bazaar' });
  }
};

// Get all bazaars (for Events Office)
const getBazaars = async (req, res) => {
  try {
    console.log('Fetching bazaars...');
    const bazaars = await Bazaar.find().sort({ createdAt: -1 });
    console.log('Found bazaars:', bazaars);
    
    res.status(200).json({ 
      message: 'Bazaars fetched successfully',
      bazaars 
    });
  } catch (err) {
    console.error('Error fetching bazaars:', err);
    res.status(500).json({ message: 'Server error fetching bazaars' });
  }
};

// Create Trip (Requirement 33)
const createTrip = async (req, res) => {
  try {
    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    console.log('Creating trip with data:', req.body);

    // Validate required fields
    if (!name || !location || !price || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Create the trip
    const trip = new Trip({
      name,
      location,
      price: parseFloat(price),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      description,
      capacity: parseInt(capacity),
      registrationDeadline: new Date(registrationDeadline),
      createdBy: req.user._id // Using placeholder ID for now
    });

    await trip.save();

    console.log('Trip created successfully:', trip);

    res.status(201).json({
      message: 'Trip created successfully',
      trip
    });

  } catch (err) {
    console.error('Error creating trip:', err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Invalid data provided' });
    }
    res.status(500).json({ message: 'Server error creating trip' });
  }
};

// Get all trips (for Events Office)
const getTrips = async (req, res) => {
  try {
    console.log('Fetching trips...');
    const trips = await Trip.find().sort({ createdAt: -1 });
    console.log('Found trips:', trips);
    
    res.status(200).json({ 
      message: 'Trips fetched successfully',
      trips 
    });
  } catch (err) {
    console.error('Error fetching trips:', err);
    res.status(500).json({ message: 'Server error fetching trips' });
  }
};

module.exports = {
  verifyEventOffice,
  createBazaar,
  getBazaars,
  createTrip,
  getTrips
};