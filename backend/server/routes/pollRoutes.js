const express = require('express');
const router = express.Router();
const { createPoll, voteOnPoll, getAllPolls } = require('../controllers/pollController');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireAuth = require('../middleware/requireAuth');

// Poll routes
router.post('/create', requireEventOffice, createPoll); // Events Office only
router.post('/:pollId/vote', requireAuth, voteOnPoll); // Authenticated users (Student/Staff/TA/Professor)
router.get('/', getAllPolls); // Public endpoint

module.exports = router;

