const express = require('express');
const router = express.Router();
const { createGymSession, getAllGymSessions, getGymSchedule, deleteGymSession, updateGymSession, cancelGymSession, registerForGymSession } = require('../controllers/gymSessionController');
const requireEventOffice = require('../middleware/requireEventOffice');
const requireRegistrationAuth = require('../middleware/requireRegistrationAuth');

// Event Office routes for gym sessions
router.post('/create', requireEventOffice, createGymSession);
router.get('/all', requireEventOffice, getAllGymSessions);

// Public route for gym schedule (accessible to Student, Staff, Events Office, TA, Professor)
router.get('/schedule', requireRegistrationAuth, getGymSchedule);
router.post('/:gymSessionId/register', requireRegistrationAuth, registerForGymSession);
// Update route (Event Office or Admin - requireEventOffice already allows admin)
router.put('/:gymSessionId', requireEventOffice, updateGymSession);

// Delete route (Event Office or Admin - requireEventOffice already allows admin)
router.delete('/:gymSessionId', requireEventOffice, deleteGymSession);

// Cancel route (Event Office or Admin)
router.post('/:gymSessionId/cancel', requireEventOffice, cancelGymSession);

module.exports = router;

