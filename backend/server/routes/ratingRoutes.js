const express = require('express');
const router = express.Router();
const { submitRating, getEventRatings, getUserRating, checkRatingEligibility } = require('../controllers/ratingController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');
const requireAuth = require('../middleware/requireAuth');

// Routes for event ratings
// Get ratings for an event (public - any authenticated user can view)
router.get('/events/:eventType/:eventId/ratings', requireAuth, getEventRatings);

// Get user's own rating for an event
router.get('/events/:eventType/:eventId/my-rating', requireRegistrationAuth, getUserRating);

// Check if user can rate an event
router.get('/events/:eventType/:eventId/can-rate', requireRegistrationAuth, checkRatingEligibility);

// Submit or update a rating (only for students, staff, TA, professors)
router.post('/events/:eventType/:eventId/rate', requireRegistrationAuth, submitRating);

module.exports = router;

