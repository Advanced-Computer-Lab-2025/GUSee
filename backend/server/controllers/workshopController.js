const Workshop = require('../models/Workshop');
const notificationController = require('./notificationController');
const User = require('../models/User');

// Create a new workshop
exports.createWorkshop = async (req, res) => {
  try {
    const newWorkshop = new Workshop(req.body);
    await newWorkshop.save();

    // Requirement 39: Notify Events Office when professor submits workshop request
    if (newWorkshop.status === 'pending') {
      try {
        const eventOfficeUsers = await User.find({ 
          role: 'event_office',
          status: 'active'
        }).select('_id');
        
        if (eventOfficeUsers.length > 0) {
          const eventOfficeIds = eventOfficeUsers.map(user => user._id);
          await notificationController.createNotificationsForUsers(
            eventOfficeIds,
            'workshop_submitted',
            'New Workshop Request',
            `Professor has submitted a new workshop request: "${newWorkshop.name}"`,
            'workshop',
            newWorkshop._id.toString(),
            { workshopName: newWorkshop.name, professorId: newWorkshop.createdBy }
          );
        }
      } catch (notifError) {
        console.error('Error sending workshop submission notification:', notifError);
        // Don't fail the request if notification fails
      }
    }

    res.status(201).json(newWorkshop);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get all workshops by professor ID
exports.getWorkshopsByProfessor = async (req, res) => {
  try {
    const workshops = await Workshop.find({ createdBy: req.params.profId });
    res.json(workshops);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update a workshop
exports.updateWorkshop = async (req, res) => {
  try {
    // Get the current workshop before updating
    const currentWorkshop = await Workshop.findById(req.params.id);
    const wasDraft = currentWorkshop && currentWorkshop.status === 'draft';

    const updatedWorkshop = await Workshop.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    res.json(updatedWorkshop);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Test route
exports.testWorkshop = (req, res) => {
  res.json({ message: 'Workshop route is working!' });
};
