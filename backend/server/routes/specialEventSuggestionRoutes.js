const express = require('express');
const router = express.Router();
const {
  submitSuggestion,
  getAllSuggestions,
  getMySuggestions
} = require('../controllers/specialEventSuggestionController');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireAuth = require('../middleware/requireAuth');

// Routes for students/staff/ta/professors to submit and view their own suggestions
router.post('/submit', requireAuth, submitSuggestion);
router.get('/my-suggestions', requireAuth, getMySuggestions);

// Route for event office to view all suggestions
router.get('/all', requireEventOffice, getAllSuggestions);

module.exports = router;
