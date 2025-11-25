const cron = require('node-cron');
const workshopController = require('../controllers/workshopController');

const setupCertificateCronJob = () => {
  cron.schedule('* * * * *', async () => {
    try {
      console.log('🕐 Running daily certificate check...');
      const count = await workshopController.sendCertificateEmailsForFinishedWorkshops();
      console.log(`✅ Sent certificates for ${count} workshops`);
    } catch (error) {
      console.error('❌ Certificate cron job failed:', error);
    }
  });
};

module.exports = { setupCertificateCronJob };