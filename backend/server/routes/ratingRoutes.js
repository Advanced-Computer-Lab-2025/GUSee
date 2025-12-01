const express = require('express');
const router = express.Router();
const { submitRating, getEventRatings, getUserRating, checkRatingEligibility, getAllRatings, deleteRating } = require('../controllers/ratingController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');
const requireAuth = require('../middleware/requireAuth');
const requireAdmin = require('../middleware/requireAdmin');

// Routes for event ratings
// Get ratings for an event (public - any authenticated user can view)
router.get('/events/:eventType/:eventId/ratings', requireAuth, getEventRatings);

// Get user's own rating for an event
router.get('/events/:eventType/:eventId/my-rating', requireRegistrationAuth, getUserRating);

// Check if user can rate an event
router.get('/events/:eventType/:eventId/can-rate', requireRegistrationAuth, checkRatingEligibility);

// Submit or update a rating (only for students, staff, TA, professors)
router.post('/events/:eventType/:eventId/rate', requireRegistrationAuth, submitRating);

// Admin routes for managing ratings/comments
router.get('/all', requireAdmin, getAllRatings);
router.delete('/:ratingId', requireAdmin, deleteRating);

module.exports = router;

