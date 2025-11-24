const Workshop = require('../models/Workshop');

// Create a new workshop
exports.createWorkshop = async (req, res) => {
  try {
    const newWorkshop = new Workshop(req.body);
    await newWorkshop.save();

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
