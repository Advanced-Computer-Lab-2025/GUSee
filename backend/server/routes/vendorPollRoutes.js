const express = require('express');
const router = express.Router();
const vendorPollController = require('../controllers/vendorPollController');
const requireLogin = require('../middleware/requireLogin');
const requireEventOffice = require('../middleware/requireEventOffice');

// Public routes (require login)
router.get('/active', requireLogin, vendorPollController.getActivePolls);
router.get('/:pollId', requireLogin, vendorPollController.getPollById);
router.get('/:pollId/results', requireLogin, vendorPollController.getPollResults);

// Voting routes
router.post('/vote', requireLogin, vendorPollController.voteForVendor);
router.post('/remove-vote', requireLogin, vendorPollController.removeVote);

// Admin/Event Office routes
router.post('/', requireLogin, requireEventOffice, vendorPollController.createVendorPoll);
router.get('/', requireLogin, requireEventOffice, vendorPollController.getAllPolls);
router.patch('/:pollId/close', requireLogin, requireEventOffice, vendorPollController.closePoll);

module.exports = router;
