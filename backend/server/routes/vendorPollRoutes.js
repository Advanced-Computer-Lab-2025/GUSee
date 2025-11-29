// vendorPollRoutes.js
const express = require('express');
const router = express.Router();
const vendorPollController = require('../controllers/vendorPollController');
const requireLogin = require('../middleware/requireLogin');
const requireEventOffice = require('../middleware/requireEventOffice');

// ----- Public / student-facing -----
router.get('/active', vendorPollController.getActivePolls);
router.get('/:pollId', vendorPollController.getPollById);
router.get('/:pollId/results', vendorPollController.getPollResults);

// ----- Voting (must be logged in as student) -----
router.post('/vote', requireLogin, vendorPollController.voteForVendor);
router.post('/remove-vote', requireLogin, vendorPollController.removeVote);

// ----- Admin / Event Office (NO middleware for create/list/close) -----
router.post('/', vendorPollController.createVendorPoll);       // CREATE poll
router.get('/', vendorPollController.getAllPolls);            // LIST all polls
router.patch('/:pollId/close', vendorPollController.closePoll); // CLOSE poll

module.exports = router;

