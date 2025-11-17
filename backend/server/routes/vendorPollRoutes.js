const express = require('express');
const router = express.Router();
const vendorPollController = require('../controllers/vendorPollController');
const requireLogin = require('../middleware/requireLogin');
const requireEventOffice = require('../middleware/requireEventOffice');

// ---- Public / read-only poll routes (NO login) ----
router.get('/active', vendorPollController.getActivePolls);
router.get('/:pollId/results', vendorPollController.getPollResults);

// If you want poll details to be public too, use this:
router.get('/:pollId', vendorPollController.getPollById);

// ---- Voting routes (still require login; students/staff must be logged in) ----
router.post('/vote', requireLogin, vendorPollController.voteForVendor);
router.post('/remove-vote', requireLogin, vendorPollController.removeVote);

// ---- Admin/Event Office routes (NO auth middleware to avoid session error) ----
router.post('/', vendorPollController.createVendorPoll);
router.get('/', vendorPollController.getAllPolls);
router.patch('/:pollId/close', vendorPollController.closePoll);

module.exports = router;
