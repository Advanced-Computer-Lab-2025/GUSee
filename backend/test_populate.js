// Test if populate is causing the issue
require('dotenv').config();
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const connectDB = require('./server/config/db');
const Bazaar = require('./server/models/Bazaar');
const mongoose = require('mongoose');

async function testPopulate() {
  try {
    await connectDB();
    console.log('✅ Connected to MongoDB\n');

    const now = new Date();
    
    // Test without populate
    console.log('🔍 Testing WITHOUT populate:');
    const bazaarsNoPopulate = await Bazaar.find({
      status: { $ne: 'archived' },
      endDate: { $gte: now }
    }).lean();
    console.log(`  Found: ${bazaarsNoPopulate.length} bazaars`);
    if (bazaarsNoPopulate.length > 0) {
      console.log(`  Sample createdBy type: ${typeof bazaarsNoPopulate[0].createdBy}`);
      console.log(`  Sample createdBy value: ${bazaarsNoPopulate[0].createdBy}`);
    }

    // Test with populate
    console.log('\n🔍 Testing WITH populate:');
    try {
      const bazaarsWithPopulate = await Bazaar.find({
        status: { $ne: 'archived' },
        endDate: { $gte: now }
      })
        .populate('createdBy', 'firstName lastName email')
        .lean();
      console.log(`  Found: ${bazaarsWithPopulate.length} bazaars`);
      if (bazaarsWithPopulate.length > 0) {
        console.log(`  Sample createdBy type: ${typeof bazaarsWithPopulate[0].createdBy}`);
        console.log(`  Sample createdBy value:`, bazaarsWithPopulate[0].createdBy);
      }
    } catch (populateErr) {
      console.error('  ❌ Populate error:', populateErr.message);
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

testPopulate();

