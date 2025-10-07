const express = require('express');
const router = express.Router();
const workshopController = require('../controllers/workshopController');

// Test route
router.get('/test', workshopController.testWorkshop);

// Create a new workshop
router.post('/', workshopController.createWorkshop);

// Get all workshops by professor ID
router.get('/:profId', workshopController.getWorkshopsByProfessor);

// Update a workshop
router.put('/:id', workshopController.updateWorkshop);

module.exports = router;
