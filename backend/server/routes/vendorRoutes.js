const express = require('express');
const router = express.Router();

const requireLogin = require('../middleware/requireLogin');
const { getUpcomingBazaars, applyToBazaar, applyForBooth } = require('../controllers/vendorController');

// All vendor routes require a valid session (vendor or user)
router.use(requireLogin);

// GET /api/vendor/bazaars/upcoming
router.get('/bazaars/upcoming', getUpcomingBazaars);

// POST /api/vendor/bazaars/:id/apply
router.post('/bazaars/:id/apply', applyToBazaar);

// POST /api/vendor/booth/apply
router.post('/booth/apply', applyForBooth);

module.exports = router;


