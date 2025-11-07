const Workshop = require('../models/Workshop');
const Notification = require('../models/Notification');

// Create a new workshop
exports.createWorkshop = async (req, res) => {
  try {
    const newWorkshop = new Workshop(req.body);
    await newWorkshop.save();

    // Check if this is a submission (status changed to pending)
    if (newWorkshop.status === 'pending') {
      await createWorkshopSubmissionNotification(newWorkshop, req.user);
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

    // Check if status changed from draft to pending (submission)
    if (wasDraft && updatedWorkshop.status === 'pending') {
      await createWorkshopSubmissionNotification(updatedWorkshop, req.user);
    }

    res.json(updatedWorkshop);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Test route
exports.testWorkshop = (req, res) => {
  res.json({ message: 'Workshop route is working!' });
};

// Helper function to create workshop submission notification
const createWorkshopSubmissionNotification = async (workshop, user) => {
  try {
    const notification = new Notification({
      type: 'workshop_submission',
      title: 'New Workshop Submission',
      message: `Professor ${user.name || user.email} submitted a workshop "${workshop.name}" for approval.`,
      recipientRole: 'events_office',
      relatedEntity: {
        type: 'workshop',
        id: workshop._id
      },
      createdBy: user._id || user.email
    });

    await notification.save();
    console.log('✅ Workshop submission notification created for Events Office');
  } catch (error) {
    console.error('❌ Error creating workshop submission notification:', error);
  }
};
