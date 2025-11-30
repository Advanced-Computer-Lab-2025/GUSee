// Test the actual queries we're using
require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const connectDB = require('./server/config/db');
const Bazaar = require('./server/models/Bazaar');
const Trip = require('./server/models/Trip');
const Conference = require('./server/models/Conference');

async function testQueries() {
  try {
    await connectDB();
    console.log('✅ Connected to MongoDB\n');

    const now = new Date();
    console.log('📅 Current date:', now, '\n');

    // Test Bazaar query (what we're actually using)
    console.log('🔍 Testing Bazaar query:');
    console.log('  Query: { status: { $ne: "archived" }, endDate: { $gte: now } }');
    const bazaars = await Bazaar.find({
      status: { $ne: 'archived' },
      endDate: { $gte: now }
    }).lean();
    console.log(`  Result: ${bazaars.length} bazaars found\n`);

    // Test Trip query
    console.log('🔍 Testing Trip query:');
    console.log('  Query: { status: { $ne: "archived" }, endDate: { $gte: now } }');
    const trips = await Trip.find({
      status: { $ne: 'archived' },
      endDate: { $gte: now }
    }).lean();
    console.log(`  Result: ${trips.length} trips found\n`);

    // Test Conference query
    console.log('🔍 Testing Conference query:');
    console.log('  Query: { status: { $in: ["published", "upcoming", "ongoing"] }, endDate: { $gte: now } }');
    const conferences = await Conference.find({
      status: { $in: ['published', 'upcoming', 'ongoing'] },
      endDate: { $gte: now }
    }).lean();
    console.log(`  Result: ${conferences.length} conferences found\n`);

    // Check what statuses actually exist
    console.log('📊 Status breakdown:');
    const allBazaars = await Bazaar.find({}).lean();
    const allTrips = await Trip.find({}).lean();
    const allConferences = await Conference.find({}).lean();
    
    console.log('  Bazaar statuses:', [...new Set(allBazaars.map(b => b.status))]);
    console.log('  Trip statuses:', [...new Set(allTrips.map(t => t.status))]);
    console.log('  Conference statuses:', [...new Set(allConferences.map(c => c.status))]);

    // Check endDate filtering
    console.log('\n📅 End date filtering:');
    const bazaarsWithFutureEnd = allBazaars.filter(b => b.endDate >= now);
    const tripsWithFutureEnd = allTrips.filter(t => t.endDate >= now);
    const conferencesWithFutureEnd = allConferences.filter(c => c.endDate >= now);
    
    console.log(`  Bazaars with endDate >= now: ${bazaarsWithFutureEnd.length}`);
    console.log(`  Trips with endDate >= now: ${tripsWithFutureEnd.length}`);
    console.log(`  Conferences with endDate >= now: ${conferencesWithFutureEnd.length}`);

    // Check combination
    console.log('\n🔍 Combined filters:');
    const bazaarsNonArchived = allBazaars.filter(b => b.status !== 'archived');
    const bazaarsNonArchivedFuture = bazaarsNonArchived.filter(b => b.endDate >= now);
    console.log(`  Bazaars (non-archived + future end): ${bazaarsNonArchivedFuture.length}`);

    const tripsNonArchived = allTrips.filter(t => t.status !== 'archived');
    const tripsNonArchivedFuture = tripsNonArchived.filter(t => t.endDate >= now);
    console.log(`  Trips (non-archived + future end): ${tripsNonArchivedFuture.length}`);

    const conferencesPublished = allConferences.filter(c => ['published', 'upcoming', 'ongoing'].includes(c.status));
    const conferencesPublishedFuture = conferencesPublished.filter(c => c.endDate >= now);
    console.log(`  Conferences (published/upcoming/ongoing + future end): ${conferencesPublishedFuture.length}`);

    const mongoose = require('mongoose');
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

testQueries();

