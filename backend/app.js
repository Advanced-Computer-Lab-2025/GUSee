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
const { setupCertificateCronJob } = require('./server/cron/certificateCron');
const app = express();

// Middleware - MUST COME BEFORE ROUTES
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'session-id', 'x-session-id'],
  exposedHeaders: ['session-id', 'x-session-id']
}));
// Request logging middleware (for debugging)
app.use((req, res, next) => {
  if (req.path.includes('/registrations')) {
    console.log(`📥 [${req.method}] ${req.path}`);
    console.log('📥 Headers:', JSON.stringify({
      'session-id': req.headers['session-id'],
      'x-session-id': req.headers['x-session-id'],
      'authorization': req.headers['authorization']?.substring(0, 50) + '...'
    }));
  }
  next();
});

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

setupCertificateCronJob();
console.log('🕐 Certificate cron job started');

app.get('/', (req, res) => {
  res.send('Backend is running!');
});

// Error handling middleware - MUST BE LAST
app.use((err, req, res, next) => {
  console.error('❌ [ERROR HANDLER]', err);
  
  // Ensure JSON response for all errors
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal server error';
  
  res.status(status).json({
    success: false,
    message: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack, error: err })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`
  });
});

module.exports = app;