const express = require('express');
const cors = require('cors');
const authRoutes = require('./server/routes/authRoutes');
const eventRoutes = require('./server/routes/eventRoutes');
const workshopRoutes = require('./server/routes/workshopRoutes');
const publicEventRoutes = require('./server/routes/publicEventRoutes');
const vendorRoutes = require('./server/routes/vendorRoutes');
const secureEventRoutes = require('./server/routes/secureEventRoutes');
const adminRoutes = require('./server/routes/admin');
const registrationRoutes = require("./server/routes/registrationRoutes");
const gymScheduleRoutes = require("./server/routes/gymScheduleRoutes");
const courtRoutes = require('./server/routes/courtRoutes');
const verificationRoutes = require('./server/routes/verificationRoutes'); // ADD THIS
const notificationRoutes = require('./server/routes/notificationRoutes');
const paymentRoutes = require('./server/routes/paymentRoutes');
const loyaltyRoutes = require('./server/routes/loyaltyRoutes');
const vendorPollRoutes = require('./server/routes/vendorPollRoutes');
const adminGymRoutes = require('./server/routes/adminGymRoutes');
const app = express();

// Middleware - MUST COME BEFORE ROUTES
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true
}));
// Increase body size limit to handle base64-encoded images (50MB limit)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/verify', verificationRoutes); // ADD THIS - verification routes
app.use('/api/events', eventRoutes);
app.use('/api/workshops', workshopRoutes);
app.use('/api/events', publicEventRoutes);
app.use('/api/secure/events', secureEventRoutes);
app.use("/api/secure/gym", gymScheduleRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/courts', courtRoutes);
app.use("/api/secure/registrations", registrationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/loyalty', loyaltyRoutes);
app.use('/api/polls', vendorPollRoutes);
app.use('/api/admin', adminGymRoutes);

app.get('/', (req, res) => {
  res.send('Backend is running!');
});

module.exports = app;