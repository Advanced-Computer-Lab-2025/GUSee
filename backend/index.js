require('dotenv').config();
const app = require('./app');
const connectDB = require('./server/config/db'); // This matches your authRoutes path
const { runEventReminderJob } = require('./server/cron/eventReminderJob');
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
  setInterval(() => {
    runEventReminderJob().catch(err =>
      console.error('[ReminderJob] failed:', err.message)
    );
  }, 60 * 1000); // run every minute