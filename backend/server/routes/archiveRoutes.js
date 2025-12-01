const express = require('express');
const router = express.Router();
const { archiveEvent, unarchiveEvent } = require('../controllers/archiveController');
const requireEventOffice = require('../middleware/requireEventOffice');

// Archive routes - Event Office only
router.post('/:eventType/:eventId/archive', requireEventOffice, archiveEvent);
router.post('/:eventType/:eventId/unarchive', requireEventOffice, unarchiveEvent);

module.exports = router;

