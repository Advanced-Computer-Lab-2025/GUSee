require('dotenv').config();
const app = require('./app');
const connectDB = require('./server/config/db'); // This matches your authRoutes path
const PORT = process.env.PORT || 4000;

connectDB()
  .then(() => {
    console.log('✅ MongoDB connected successfully');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Event Office API available at: http://localhost:${PORT}/api/events`);
      console.log(`🔐 Auth API available at: http://localhost:${PORT}/api/auth`);
    });
  })
  .catch((error) => {
    console.error('❌ MongoDB connection failed:', error);
    process.exit(1);
  });

// Event reminder job - runs every 15 minutes to check for upcoming events
const { runEventReminderJob } = require('./server/jobs/eventReminderJob');
setInterval(() => {
  runEventReminderJob().catch(err =>
    console.error('[ReminderJob] failed:', err.message)
  );
}, 15 * 60 * 1000); // run every 15 minutes

// Workshop certificate job - runs every minute to check for completed workshops and send certificates
const { checkAndSendCertificates } = require('./server/jobs/workshopCertificateJob');
setInterval(() => {
  checkAndSendCertificates().catch(err =>
    console.error('[CertificateJob] failed:', err.message)
  );
}, 60 * 1000); // run every 1 minute