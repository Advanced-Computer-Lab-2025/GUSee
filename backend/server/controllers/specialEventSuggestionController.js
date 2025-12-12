const SpecialEventSuggestion = require('../models/SpecialEventSuggestion');
const User = require('../models/User');

// Submit a suggestion for a special event
const submitSuggestion = async (req, res) => {
  try {
    const { name, type, artistName, description, location, suggestedDate, suggestedTime, additionalNotes } = req.body;

    // Validate required fields
    if (!name || !type || !description) {
      return res.status(400).json({ 
        success: false,
        message: 'Name, type, and description are required' 
      });
    }

    // Validate user role (only students, staff, TA, and professors can submit)
    const allowedRoles = ['student', 'staff', 'ta', 'professor'];
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Only students, staff, TAs, and professors can submit suggestions' 
      });
    }

    // Get the user who submitted this suggestion
    let submittedBy = null;
    if (req.user && req.user._id) {
      submittedBy = req.user._id;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        submittedBy = user._id;
      }
    }

    if (!submittedBy) {
      return res.status(401).json({ 
        success: false,
        message: 'Unable to identify user' 
      });
    }

    // Validate suggested date if provided
    let validatedDate = null;
    if (suggestedDate) {
      validatedDate = new Date(suggestedDate);
      if (isNaN(validatedDate.getTime())) {
        return res.status(400).json({ 
          success: false,
          message: 'Invalid suggested date format' 
        });
      }
    }

    // Create new suggestion
    const suggestion = new SpecialEventSuggestion({
      name: name.trim(),
      type: type.trim(),
      artistName: artistName ? artistName.trim() : '',
      description: description.trim(),
      location: location ? location.trim() : '',
      suggestedDate: validatedDate,
      suggestedTime: suggestedTime ? suggestedTime.trim() : '',
      additionalNotes: additionalNotes ? additionalNotes.trim() : '',
      submittedBy: submittedBy,
      status: 'pending'
    });

    await suggestion.save();

    // Populate submitter info for response
    await suggestion.populate('submittedBy', 'firstName lastName email role');

    console.log(`✅ Special Event Suggestion submitted: ${suggestion.name} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      message: 'Suggestion submitted successfully',
      suggestion: {
        id: suggestion._id,
        name: suggestion.name,
        type: suggestion.type,
        artistName: suggestion.artistName,
        description: suggestion.description,
        location: suggestion.location,
        suggestedDate: suggestion.suggestedDate,
        suggestedTime: suggestion.suggestedTime,
        additionalNotes: suggestion.additionalNotes,
        status: suggestion.status,
        submittedBy: {
          firstName: suggestion.submittedBy.firstName,
          lastName: suggestion.submittedBy.lastName,
          email: suggestion.submittedBy.email,
          role: suggestion.submittedBy.role
        },
        createdAt: suggestion.createdAt
      }
    });

  } catch (err) {
    console.error('Error submitting suggestion:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error during suggestion submission' 
    });
  }
};

// Get all suggestions (for Event Office)
const getAllSuggestions = async (req, res) => {
  try {
    // Verify user is event_office or admin
    if (!req.user || (req.user.role !== 'event_office' && req.user.role !== 'admin')) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied. Event Office privileges required.' 
      });
    }

    // Get query parameters for filtering
    const { status } = req.query;

    // Build query
    const query = {};
    if (status && ['pending', 'reviewed', 'approved', 'rejected'].includes(status)) {
      query.status = status;
    }

    // Fetch suggestions with submitter info
    const suggestions = await SpecialEventSuggestion.find(query)
      .populate('submittedBy', 'firstName lastName email role')
      .populate('reviewedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const suggestionsWithDetails = suggestions.map(suggestion => ({
      id: suggestion._id,
      name: suggestion.name,
      type: suggestion.type,
      artistName: suggestion.artistName,
      description: suggestion.description,
      location: suggestion.location,
      suggestedDate: suggestion.suggestedDate,
      suggestedTime: suggestion.suggestedTime,
      additionalNotes: suggestion.additionalNotes,
      status: suggestion.status,
      submittedBy: suggestion.submittedBy ? {
        firstName: suggestion.submittedBy.firstName,
        lastName: suggestion.submittedBy.lastName,
        email: suggestion.submittedBy.email,
        role: suggestion.submittedBy.role
      } : null,
      reviewedBy: suggestion.reviewedBy ? {
        firstName: suggestion.reviewedBy.firstName,
        lastName: suggestion.reviewedBy.lastName,
        email: suggestion.reviewedBy.email
      } : null,
      reviewedAt: suggestion.reviewedAt,
      reviewNotes: suggestion.reviewNotes,
      createdAt: suggestion.createdAt,
      updatedAt: suggestion.updatedAt
    }));

    res.status(200).json({
      success: true,
      suggestions: suggestionsWithDetails
    });

  } catch (err) {
    console.error('Error fetching suggestions:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching suggestions' 
    });
  }
};

// Get suggestions submitted by current user (for students/staff/ta/professors)
const getMySuggestions = async (req, res) => {
  try {
    // Get the user
    let userId = null;
    if (req.user && req.user._id) {
      userId = req.user._id;
    } else if (req.user && req.user.email) {
      const user = await User.findOne({ email: req.user.email });
      if (user) {
        userId = user._id;
      }
    }

    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: 'Unable to identify user' 
      });
    }

    // Fetch user's suggestions
    const suggestions = await SpecialEventSuggestion.find({ submittedBy: userId })
      .populate('reviewedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const suggestionsWithDetails = suggestions.map(suggestion => ({
      id: suggestion._id,
      name: suggestion.name,
      type: suggestion.type,
      artistName: suggestion.artistName,
      description: suggestion.description,
      location: suggestion.location,
      suggestedDate: suggestion.suggestedDate,
      suggestedTime: suggestion.suggestedTime,
      additionalNotes: suggestion.additionalNotes,
      status: suggestion.status,
      reviewedBy: suggestion.reviewedBy ? {
        firstName: suggestion.reviewedBy.firstName,
        lastName: suggestion.reviewedBy.lastName,
        email: suggestion.reviewedBy.email
      } : null,
      reviewedAt: suggestion.reviewedAt,
      reviewNotes: suggestion.reviewNotes,
      createdAt: suggestion.createdAt,
      updatedAt: suggestion.updatedAt
    }));

    res.status(200).json({
      success: true,
      suggestions: suggestionsWithDetails
    });

  } catch (err) {
    console.error('Error fetching user suggestions:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching suggestions' 
    });
  }
};

module.exports = {
  submitSuggestion,
  getAllSuggestions,
  getMySuggestions
};
