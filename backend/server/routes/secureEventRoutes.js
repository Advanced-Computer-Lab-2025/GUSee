const express = require('express');
const { getUpcoming, searchEvents } = require('../controllers/publicEventController');
const requireLogin = require('../middleware/requireLogin'); // session-based middleware you added

const router = express.Router();
router.use(requireLogin); // protect everything below

router.get('/upcoming', getUpcoming);
router.get('/search', searchEvents);

module.exports = router;
