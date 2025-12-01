const express = require('express');
const router = express.Router();
const { createWorkshop, getPendingWorkshops, approveWorkshop, rejectWorkshop, requestEdits, deleteWorkshop, getMyWorkshops, updateWorkshop, getWorkshopParticipants } = require('../controllers/workshopController');
const requireProfessor = require('../middleware/requireProfessor');
const requireEventOffice = require('../middleware/requireEventOffice');

// Professor routes for workshop management
router.post('/create', requireProfessor, createWorkshop);
router.get('/my-workshops', requireProfessor, getMyWorkshops);
router.get('/:workshopId/participants', requireProfessor, getWorkshopParticipants);
router.put('/:workshopId', requireProfessor, updateWorkshop);

// Events Office routes for workshop approval
router.get('/pending', requireEventOffice, getPendingWorkshops);
router.post('/:workshopId/approve', requireEventOffice, approveWorkshop);
router.post('/:workshopId/reject', requireEventOffice, rejectWorkshop);
router.post('/:workshopId/request-edits', requireEventOffice, requestEdits);

// Delete route (Event Office or Admin - requireEventOffice already allows admin)
router.delete('/:workshopId', requireEventOffice, deleteWorkshop);

module.exports = router;

