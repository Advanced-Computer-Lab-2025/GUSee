const express = require('express');
const cors = require('cors');
const authRoutes = require('./server/routes/authRoutes');
const verificationRoutes = require('./server/routes/verificationRoutes');
const bazaarRoutes = require('./server/routes/bazaarRoutes');
const workshopRoutes = require('./server/routes/workshopRoutes');
const eventRoutes = require('./server/routes/eventRoutes');
const registrationRoutes = require('./server/routes/registrationRoutes');
const bazaarApplicationRoutes = require('./server/routes/bazaarApplicationRoutes');
const ratingRoutes = require('./server/routes/ratingRoutes');
const paymentRoutes = require('./server/routes/paymentRoutes');
const vendorPaymentRoutes = require('./server/routes/vendorPaymentRoutes');
const gymSessionRoutes = require('./server/routes/gymSessionRoutes');
const courtRoutes = require('./server/routes/courtRoutes');
const boothApplicationRoutes = require('./server/routes/boothApplicationRoutes');
const vendorParticipationRoutes = require('./server/routes/vendorParticipationRoutes');
const favoriteRoutes = require('./server/routes/favoriteRoutes');
const notificationRoutes = require('./server/routes/notificationRoutes');
const loyaltyPartnerRoutes = require('./server/routes/loyaltyPartnerRoutes');
const exportRoutes = require('./server/routes/exportRoutes');
const reportRoutes = require('./server/routes/reportRoutes');
const archiveRoutes = require('./server/routes/archiveRoutes');
const qrCodeRoutes = require('./server/routes/qrCodeRoutes');
const vendorApplicationRoutes = require('./server/routes/vendorApplicationRoutes');
const loyaltyProgramRoutes = require('./server/routes/loyaltyProgramRoutes');
const pollRoutes = require('./server/routes/pollRoutes');
const waitlistRoutes = require('./server/routes/waitlistRoutes');
const specialEventRoutes = require('./server/routes/specialEventRoutes');
const specialEventSuggestionRoutes = require('./server/routes/specialEventSuggestionRoutes');
const eventReminderJob = require('./server/jobs/eventReminderJob');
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
app.use('/api/verify', verificationRoutes);
app.use('/api/events', bazaarRoutes);
app.use('/api/workshops', workshopRoutes);
app.use('/api', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/applications', bazaarApplicationRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/vendor-payments', vendorPaymentRoutes);
app.use('/api/gym-sessions', gymSessionRoutes);
app.use('/api/courts', courtRoutes);
app.use('/api/booth-applications', boothApplicationRoutes);
app.use('/api/vendor-participations', vendorParticipationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/loyalty-partners', loyaltyPartnerRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/archive', archiveRoutes);
app.use('/api/qrcode', qrCodeRoutes);
app.use('/api/vendor-applications', vendorApplicationRoutes);
app.use('/api/loyalty-program', loyaltyProgramRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/vendor-booth-polls', require('./server/routes/vendorBoothPollRoutes'));
app.use('/api/waitlist', waitlistRoutes);
app.use('/api/special-events', specialEventRoutes);
app.use('/api/special-event-suggestions', specialEventSuggestionRoutes);
app.get('/', (req, res) => {
  res.send('Backend is running!');
});

// Schedule event reminders every 5 minutes
setInterval(() => {
  eventReminderJob.runEventReminderJob()
    .then(() => console.log('🔔 Event reminder job executed'))
    .catch(err => console.error('❌ Event reminder job error:', err));
}, 5 * 60 * 1000); // 5 minutes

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