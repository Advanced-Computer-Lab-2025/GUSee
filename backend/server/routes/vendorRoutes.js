const express = require('express');
const router = express.Router();

const requireLogin = require('../middleware/requireLogin');
const { getUpcomingBazaars } = require('../controllers/vendorController');

// All vendor routes require a valid session (vendor or user)
router.use(requireLogin);

// GET /api/vendor/bazaars/upcoming
router.get('/bazaars/upcoming', getUpcomingBazaars);

module.exports = router;


