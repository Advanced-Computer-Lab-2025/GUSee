const express = require('express');
const router = express.Router();
const { archiveEvent, unarchiveEvent } = require('../controllers/archiveController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Archive routes - Event Office only
router.post('/:eventType/:eventId/archive', (req, res, next) => {
  console.log(`📥 [ARCHIVE ROUTE] POST /archive/${req.params.eventType}/${req.params.eventId}/archive`);
  console.log(`📥 [ARCHIVE ROUTE] Headers:`, {
    'session-id': req.headers['session-id'],
    'x-session-id': req.headers['x-session-id']
  });
  next();
}, requireEventOffice, archiveEvent);

router.post('/:eventType/:eventId/unarchive', requireEventOffice, unarchiveEvent);

module.exports = router;

