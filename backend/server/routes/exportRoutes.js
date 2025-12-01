const express = require('express');
const router = express.Router();
const { exportEventRegistrations } = require('../controllers/exportController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Export routes - Event Office only
router.get('/events/:eventType/:eventId/registrations', (req, res, next) => {
  console.log(`📥 [EXPORT ROUTE] GET /export/events/${req.params.eventType}/${req.params.eventId}/registrations`);
  console.log(`📥 [EXPORT ROUTE] Params:`, req.params);
  next();
}, requireEventOffice, exportEventRegistrations);

module.exports = router;

