const express = require('express');
const router = express.Router();
const {
  addToFavorites,
  removeFromFavorites,
  getFavorites,
  checkFavorite
} = require('../controllers/favoriteController');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// Add event to favorites (Student, Staff, TA, Professor)
router.post('/add', requireRegistrationAuth, addToFavorites);

// Remove event from favorites (Student, Staff, TA, Professor)
router.post('/remove', requireRegistrationAuth, removeFromFavorites);

// Get user's favorites (Student, Staff, TA, Professor)
router.get('/list', requireRegistrationAuth, getFavorites);

// Check if event is in favorites (Student, Staff, TA, Professor)
router.get('/check/:eventType/:eventId', requireRegistrationAuth, checkFavorite);

module.exports = router;

