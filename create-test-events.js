const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

// Load environment variables from backend/.env
const envPath = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      const value = valueParts.join('=').trim();
      if (value) {
        process.env[key.trim()] = value;
      }
    }
  });
  console.log('✅ Loaded environment variables from backend/.env');
}

// Connect to MongoDB
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/gusee';
console.log('🔌 Connecting to MongoDB Atlas...');
mongoose.connect(mongoUri).then(() => {
  console.log('✅ Connected to MongoDB\n');
}).catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
  process.exit(1);
});

// Define schemas
const workshopSchema = new mongoose.Schema({
  title: String,
  description: String,
  instructor: String,
  startDate: Date,
  endDate: Date,
  location: String,
  capacity: Number,
  enrolled: { type: Number, default: 0 },
  price: Number,
  status: { type: String, default: 'upcoming' },
  category: String,
  imageUrl: String,
  createdBy: mongoose.Schema.Types.ObjectId,
  createdAt: { type: Date, default: Date.now }
});

const tripSchema = new mongoose.Schema({
  name: String,
  description: String,
  destination: String,
  startDate: Date,
  endDate: Date,
  price: Number,
  capacity: Number,
  enrolled: { type: Number, default: 0 },
  status: { type: String, default: 'upcoming' },
  imageUrl: String,
  itinerary: [String],
  included: [String],
  createdBy: mongoose.Schema.Types.ObjectId,
  createdAt: { type: Date, default: Date.now }
});

const Workshop = mongoose.model('Workshop', workshopSchema);
const Trip = mongoose.model('Trip', tripSchema);

async function createTestEvents() {
  try {
    console.log('🔄 Creating test events with future dates...\n');

    // Get dates for future events
    const now = new Date();
    const oneWeekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const twoWeeksFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const threeWeeksFromNow = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
    const oneMonthFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const twoMonthsFromNow = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    // Create Workshops
    const workshops = [
      {
        title: 'Web Development Bootcamp',
        description: 'Learn modern web development with React, Node.js, and MongoDB. Build real-world projects and deploy them to production.',
        instructor: 'Dr. Sarah Johnson',
        startDate: twoWeeksFromNow,
        endDate: new Date(twoWeeksFromNow.getTime() + 3 * 24 * 60 * 60 * 1000),
        location: 'Computer Lab A, Building 3',
        capacity: 30,
        enrolled: 5,
        price: 75.00,
        status: 'upcoming',
        category: 'Technology',
        imageUrl: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800'
      },
      {
        title: 'Data Science with Python',
        description: 'Master data analysis, visualization, and machine learning using Python. Hands-on projects with real datasets.',
        instructor: 'Prof. Michael Chen',
        startDate: threeWeeksFromNow,
        endDate: new Date(threeWeeksFromNow.getTime() + 5 * 24 * 60 * 60 * 1000),
        location: 'Data Science Lab, Building 5',
        capacity: 25,
        enrolled: 8,
        price: 120.00,
        status: 'upcoming',
        category: 'Technology',
        imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800'
      },
      {
        title: 'Digital Marketing Masterclass',
        description: 'Learn SEO, social media marketing, content strategy, and analytics. Get certified in Google Ads and Facebook Marketing.',
        instructor: 'Emma Williams',
        startDate: oneMonthFromNow,
        endDate: new Date(oneMonthFromNow.getTime() + 2 * 24 * 60 * 60 * 1000),
        location: 'Marketing Lab, Building 2',
        capacity: 40,
        enrolled: 12,
        price: 85.00,
        status: 'upcoming',
        category: 'Business',
        imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800'
      },
      {
        title: 'Mobile App Development',
        description: 'Build iOS and Android apps using React Native. Learn app deployment, push notifications, and monetization strategies.',
        instructor: 'Dr. James Anderson',
        startDate: oneWeekFromNow,
        endDate: new Date(oneWeekFromNow.getTime() + 4 * 24 * 60 * 60 * 1000),
        location: 'Mobile Dev Lab, Building 4',
        capacity: 20,
        enrolled: 3,
        price: 95.00,
        status: 'upcoming',
        category: 'Technology',
        imageUrl: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800'
      },
      {
        title: 'UI/UX Design Workshop',
        description: 'Master user interface and user experience design. Learn Figma, prototyping, user research, and design thinking.',
        instructor: 'Lisa Martinez',
        startDate: twoMonthsFromNow,
        endDate: new Date(twoMonthsFromNow.getTime() + 3 * 24 * 60 * 60 * 1000),
        location: 'Design Studio, Building 1',
        capacity: 35,
        enrolled: 10,
        price: 65.00,
        status: 'upcoming',
        category: 'Design',
        imageUrl: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800'
      },
      {
        title: 'Cybersecurity Fundamentals',
        description: 'Learn ethical hacking, network security, cryptography, and security best practices. Hands-on penetration testing labs.',
        instructor: 'Dr. Robert Taylor',
        startDate: threeWeeksFromNow,
        endDate: new Date(threeWeeksFromNow.getTime() + 4 * 24 * 60 * 60 * 1000),
        location: 'Security Lab, Building 6',
        capacity: 25,
        enrolled: 7,
        price: 110.00,
        status: 'upcoming',
        category: 'Technology',
        imageUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800'
      }
    ];

    // Create Trips
    const trips = [
      {
        name: 'Cairo Historical Tour',
        description: 'Explore the ancient wonders of Cairo including the Pyramids of Giza, Egyptian Museum, and Khan el-Khalili bazaar.',
        destination: 'Cairo, Egypt',
        startDate: oneMonthFromNow,
        endDate: new Date(oneMonthFromNow.getTime() + 3 * 24 * 60 * 60 * 1000),
        price: 250.00,
        capacity: 50,
        enrolled: 15,
        status: 'upcoming',
        imageUrl: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?w=800',
        itinerary: [
          'Day 1: Pyramids of Giza and Sphinx',
          'Day 2: Egyptian Museum and Citadel',
          'Day 3: Khan el-Khalili and Islamic Cairo',
          'Day 4: Saqqara and Memphis'
        ],
        included: ['Transportation', 'Hotel accommodation', 'Breakfast', 'Tour guide', 'Entry tickets']
      },
      {
        name: 'Alexandria Coastal Adventure',
        description: 'Visit the Mediterranean pearl of Egypt. Explore ancient libraries, Roman amphitheaters, and beautiful beaches.',
        destination: 'Alexandria, Egypt',
        startDate: twoWeeksFromNow,
        endDate: new Date(twoWeeksFromNow.getTime() + 2 * 24 * 60 * 60 * 1000),
        price: 180.00,
        capacity: 40,
        enrolled: 10,
        status: 'upcoming',
        imageUrl: 'https://images.unsplash.com/photo-1568322445389-f64ac2515020?w=800',
        itinerary: [
          'Day 1: Bibliotheca Alexandrina and Citadel of Qaitbay',
          'Day 2: Roman Amphitheater and Montaza Palace',
          'Day 3: Corniche and local markets'
        ],
        included: ['Transportation', 'Hotel accommodation', 'Meals', 'Tour guide', 'Entry tickets']
      },
      {
        name: 'Luxor & Aswan Nile Cruise',
        description: 'Sail the Nile River and discover ancient temples, tombs, and monuments. A journey through 5000 years of history.',
        destination: 'Luxor & Aswan, Egypt',
        startDate: twoMonthsFromNow,
        endDate: new Date(twoMonthsFromNow.getTime() + 5 * 24 * 60 * 60 * 1000),
        price: 450.00,
        capacity: 30,
        enrolled: 8,
        status: 'upcoming',
        imageUrl: 'https://images.unsplash.com/photo-1539768942893-daf53e448371?w=800',
        itinerary: [
          'Day 1: Luxor Temple and Karnak Temple',
          'Day 2: Valley of the Kings and Hatshepsut Temple',
          'Day 3: Nile Cruise to Edfu',
          'Day 4: Kom Ombo Temple',
          'Day 5: Philae Temple and Aswan High Dam',
          'Day 6: Abu Simbel Temples'
        ],
        included: ['Nile cruise accommodation', 'All meals', 'Tour guide', 'Entry tickets', 'Transportation']
      },
      {
        name: 'Red Sea Diving Experience',
        description: 'Discover the underwater paradise of the Red Sea. Perfect for beginners and experienced divers.',
        destination: 'Hurghada, Egypt',
        startDate: threeWeeksFromNow,
        endDate: new Date(threeWeeksFromNow.getTime() + 4 * 24 * 60 * 60 * 1000),
        price: 320.00,
        capacity: 25,
        enrolled: 12,
        status: 'upcoming',
        imageUrl: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800',
        itinerary: [
          'Day 1: Arrival and beach orientation',
          'Day 2: Beginner diving course',
          'Day 3: Coral reef exploration',
          'Day 4: Advanced diving spots',
          'Day 5: Snorkeling and water sports'
        ],
        included: ['Resort accommodation', 'All meals', 'Diving equipment', 'Certified instructor', 'Boat trips']
      },
      {
        name: 'Siwa Oasis Desert Safari',
        description: 'Experience the magic of the Western Desert. Visit ancient ruins, natural springs, and sleep under the stars.',
        destination: 'Siwa Oasis, Egypt',
        startDate: oneMonthFromNow,
        endDate: new Date(oneMonthFromNow.getTime() + 3 * 24 * 60 * 60 * 1000),
        price: 280.00,
        capacity: 20,
        enrolled: 6,
        status: 'upcoming',
        imageUrl: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?w=800',
        itinerary: [
          'Day 1: Journey to Siwa and Shali Fortress',
          'Day 2: Cleopatra Spring and salt lakes',
          'Day 3: Great Sand Sea safari',
          'Day 4: Mountain of the Dead and return'
        ],
        included: ['4x4 transportation', 'Desert camping', 'Meals', 'Tour guide', 'Entry tickets']
      }
    ];

    // Insert workshops
    console.log('📚 Creating workshops...');
    const createdWorkshops = await Workshop.insertMany(workshops);
    console.log(`✅ Created ${createdWorkshops.length} workshops\n`);

    // Insert trips
    console.log('✈️ Creating trips...');
    const createdTrips = await Trip.insertMany(trips);
    console.log(`✅ Created ${createdTrips.length} trips\n`);

    // Display summary
    console.log('📊 Summary of Created Events:\n');
    console.log('WORKSHOPS:');
    createdWorkshops.forEach((w, i) => {
      console.log(`${i + 1}. ${w.title}`);
      console.log(`   Price: $${w.price.toFixed(2)}`);
      console.log(`   Date: ${w.startDate.toLocaleDateString()}`);
      console.log(`   Capacity: ${w.enrolled}/${w.capacity}`);
      console.log('');
    });

    console.log('TRIPS:');
    createdTrips.forEach((t, i) => {
      console.log(`${i + 1}. ${t.name}`);
      console.log(`   Price: $${t.price.toFixed(2)}`);
      console.log(`   Date: ${t.startDate.toLocaleDateString()}`);
      console.log(`   Capacity: ${t.enrolled}/${t.capacity}`);
      console.log('');
    });

    console.log('✅ All test events created successfully!');
    console.log('\n🎯 You can now test payment functionality with these events.');
    console.log('💡 All events have future dates and are available for registration.\n');

  } catch (error) {
    console.error('❌ Error creating test events:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed.');
  }
}

// Run the script
createTestEvents();
