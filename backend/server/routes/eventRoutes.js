const express = require('express');
const router = express.Router();
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');

// Test route to check if body parsing works
router.post('/test-body', (req, res) => {
  console.log('Request body:', req.body);
  console.log('Request headers:', req.headers);
  res.json({ 
    message: 'Body test successful',
    receivedBody: req.body 
  });
});

// Bazaar routes
router.get('/bazaars', async (req, res) => {
  try {
    console.log('📋 Fetching all bazaars...');
    const bazaars = await Bazaar.find().sort({ createdAt: -1 });
    console.log(`✅ Found ${bazaars.length} bazaars`);
    
    res.json({ 
      message: 'Bazaars fetched successfully',
      bazaars 
    });
  } catch (error) {
    console.error('❌ Error fetching bazaars:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/bazaars/create', async (req, res) => {
  try {
    console.log('📦 Request body:', req.body);
    console.log('📦 Request headers:', req.headers);
    
    // Check if body exists
    if (!req.body) {
      return res.status(400).json({ error: 'Request body is missing' });
    }

    const { name, startDate, endDate, location, description, registrationDeadline } = req.body;

    // Check if all required fields are present
    if (!name || !startDate || !endDate || !location || !description || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required',
        received: { name, startDate, endDate, location, description, registrationDeadline }
      });
    }

    const bazaar = new Bazaar({
      name,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location,
      description,
      registrationDeadline: new Date(registrationDeadline),
      createdBy: 'event-office-placeholder'
    });

    await bazaar.save();
    console.log('✅ Bazaar saved successfully:', bazaar);

    res.json({
      message: 'Bazaar created successfully',
      bazaar
    });
  } catch (error) {
    console.error('❌ Error creating bazaar:', error);
    res.status(500).json({ error: error.message });
  }
});

// Trip routes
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
    console.log('📦 Creating trip with body:', req.body);
    
    if (!req.body) {
      return res.status(400).json({ error: 'Request body is missing' });
    }

    const { name, location, price, startDate, endDate, description, capacity, registrationDeadline } = req.body;

    if (!name || !location || !price || !startDate || !endDate || !description || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        error: 'All fields are required',
        received: req.body 
      });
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
      createdBy: 'event-office-placeholder'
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

module.exports = router;