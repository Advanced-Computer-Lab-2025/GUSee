// Debug script to check what's actually in the database
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const connectDB = require('./server/config/db');
const Bazaar = require('./server/models/Bazaar');
const Trip = require('./server/models/Trip');
const Conference = require('./server/models/Conference');
const Workshop = require('./server/models/Workshop');

async function debugEvents() {
  try {
    // Connect to MongoDB using the same connection as the app
    await connectDB();
    console.log('✅ Connected to MongoDB');

    const now = new Date();
    console.log('\n📅 Current date:', now);
    console.log('\n🔍 Checking Bazaars...');
    
    // Get all bazaars (no filters)
    const allBazaars = await Bazaar.find({}).lean();
    console.log(`Total bazaars in DB: ${allBazaars.length}`);
    if (allBazaars.length > 0) {
      console.log('Sample bazaar:', JSON.stringify(allBazaars[0], null, 2));
      console.log('\nBazaar statuses:', [...new Set(allBazaars.map(b => b.status))]);
      console.log('Bazaar start dates:', allBazaars.map(b => ({ 
        name: b.name, 
        startDate: b.startDate, 
        endDate: b.endDate,
        status: b.status,
        startInFuture: b.startDate > now,
        endInFuture: b.endDate > now
      })));
    }

    // Test the query we're using
    const filteredBazaars = await Bazaar.find({
      status: { $in: ['upcoming', 'ongoing'] },
      endDate: { $gte: now }
    }).lean();
    console.log(`\nBazaars matching our query: ${filteredBazaars.length}`);

    console.log('\n🔍 Checking Trips...');
    const allTrips = await Trip.find({}).lean();
    console.log(`Total trips in DB: ${allTrips.length}`);
    if (allTrips.length > 0) {
      console.log('Sample trip:', JSON.stringify(allTrips[0], null, 2));
      console.log('\nTrip statuses:', [...new Set(allTrips.map(t => t.status))]);
    }
    const filteredTrips = await Trip.find({
      status: { $in: ['upcoming', 'ongoing'] },
      endDate: { $gte: now }
    }).lean();
    console.log(`Trips matching our query: ${filteredTrips.length}`);

    console.log('\n🔍 Checking Conferences...');
    const allConferences = await Conference.find({}).lean();
    console.log(`Total conferences in DB: ${allConferences.length}`);
    if (allConferences.length > 0) {
      console.log('Sample conference:', JSON.stringify(allConferences[0], null, 2));
      console.log('\nConference statuses:', [...new Set(allConferences.map(c => c.status))]);
    }
    const filteredConferences = await Conference.find({
      status: { $in: ['upcoming', 'ongoing'] },
      endDate: { $gte: now }
    }).lean();
    console.log(`Conferences matching our query: ${filteredConferences.length}`);

    console.log('\n🔍 Checking Workshops...');
    const allWorkshops = await Workshop.find({}).lean();
    console.log(`Total workshops in DB: ${allWorkshops.length}`);
    if (allWorkshops.length > 0) {
      console.log('Sample workshop:', JSON.stringify(allWorkshops[0], null, 2));
      console.log('\nWorkshop statuses:', [...new Set(allWorkshops.map(w => w.status))]);
    }
    const filteredWorkshops = await Workshop.find({
      status: { $in: ['approved', 'upcoming', 'ongoing'] },
      endDate: { $gte: now }
    }).lean();
    console.log(`Workshops matching our query: ${filteredWorkshops.length}`);

    const mongoose = require('mongoose');
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

debugEvents();

