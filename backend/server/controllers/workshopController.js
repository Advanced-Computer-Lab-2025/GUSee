const Workshop = require('../models/Workshop');
const User = require('../models/User');
const EventRegistration = require('../models/EventRegistration');
const Notification = require('../models/Notification');
const { sendCertificateEmail } = require('../utils/emailService');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');
const mongoose = require('mongoose');

// Create a new workshop
const createWorkshop = async (req, res) => {
  try {
    const { 
      name, 
      location, 
      startDate, 
      endDate, 
      description, 
      fullAgenda, 
      facultyResponsible, 
      participatingProfessors, 
      requiredBudget, 
      fundingSource, 
      extraRequiredResources, 
      capacity, 
      registrationDeadline 
    } = req.body;

    // Validate required fields
    if (!name || !location || !startDate || !endDate || !description || !fullAgenda || 
        !facultyResponsible || !requiredBudget || !fundingSource || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All required fields must be provided: name, location, startDate, endDate, description, fullAgenda, facultyResponsible, requiredBudget, fundingSource, capacity, registrationDeadline' 
      });
    }

    // Validate location
    if (!['GUC Cairo', 'GUC Berlin'].includes(location)) {
      return res.status(400).json({ 
        message: 'Location must be either "GUC Cairo" or "GUC Berlin"' 
      });
    }

    // Validate funding source
    if (!['external', 'GUC'].includes(fundingSource)) {
      return res.status(400).json({ 
        message: 'Funding source must be either "external" or "GUC"' 
      });
    }

    // Validate budget
    if (requiredBudget < 0) {
      return res.status(400).json({ 
        message: 'Required budget must be a positive number' 
      });
    }

    // Validate capacity
    if (capacity < 1) {
      return res.status(400).json({ 
        message: 'Capacity must be at least 1' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the workshop start date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Get the professor user who created this workshop
    let createdBy = null;
    if (req.user && req.user._id) {
      createdBy = req.user._id;
    } else if (req.user && req.user.email) {
      const professorUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['professor', 'admin'] } 
      });
      if (professorUser) {
        createdBy = professorUser._id;
      }
    }

    if (!createdBy) {
      return res.status(401).json({ 
        message: 'Unable to identify professor user' 
      });
    }

    // Process participating professors (can be string or array)
    let professorsArray = [];
    if (participatingProfessors) {
      if (Array.isArray(participatingProfessors)) {
        professorsArray = participatingProfessors.filter(p => p && p.trim());
      } else if (typeof participatingProfessors === 'string') {
        // Split by comma or newline
        professorsArray = participatingProfessors
          .split(/[,\n]/)
          .map(p => p.trim())
          .filter(p => p);
      }
    }

    // Create new workshop (status starts as 'pending' for approval)
    const workshop = new Workshop({
      name: name.trim(),
      location: location,
      startDate: start,
      endDate: end,
      description: description.trim(),
      fullAgenda: fullAgenda.trim(),
      facultyResponsible: facultyResponsible.trim(),
      participatingProfessors: professorsArray,
      requiredBudget: parseFloat(requiredBudget),
      fundingSource: fundingSource,
      extraRequiredResources: extraRequiredResources ? extraRequiredResources.trim() : '',
      capacity: parseInt(capacity),
      registrationDeadline: deadline,
      createdBy: createdBy,
      status: 'pending' // Workshops need approval
    });

    await workshop.save();

    // Notify Event Office about the pending workshop approval
    try {
      const professorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email || 'A professor';
      await sendNotificationsToUsers(
        ['event_office'],
        'workshop_submitted',
        'Workshop Approval Needed',
        `${professorName} submitted a new workshop request: "${workshop.name}"`,
        'workshop',
        workshop._id
      );
      console.log(`✅ Event Office notified about workshop submission: ${workshop.name}`);
    } catch (notifErr) {
      console.error('Error notifying Event Office about workshop submission:', notifErr);
      // Don't fail the workshop creation if notification fails
    }

    console.log(`✅ Workshop created: ${workshop.name} by ${req.user.email}`);

    res.status(201).json({
      message: 'Workshop created successfully and submitted for approval',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        location: workshop.location,
        startDate: workshop.startDate,
        endDate: workshop.endDate,
        description: workshop.description,
        fullAgenda: workshop.fullAgenda,
        facultyResponsible: workshop.facultyResponsible,
        participatingProfessors: workshop.participatingProfessors,
        requiredBudget: workshop.requiredBudget,
        fundingSource: workshop.fundingSource,
        extraRequiredResources: workshop.extraRequiredResources,
        capacity: workshop.capacity,
        registrationDeadline: workshop.registrationDeadline,
        status: workshop.status,
        createdAt: workshop.createdAt
      }
    });

  } catch (err) {
    console.error('Error creating workshop:', err);
    res.status(500).json({ message: 'Server error during workshop creation' });
  }
};

// Get all pending workshops (for Events Office to review)
const getPendingWorkshops = async (req, res) => {
  try {
    const workshops = await Workshop.find({ status: 'pending' })
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 }) // Newest first
      .lean();

    // Handle populate failures and normalize IDs
    const processedWorkshops = workshops.map(workshop => {
      if (!workshop.createdBy || typeof workshop.createdBy === 'string') {
        workshop.createdBy = { 
          email: workshop.createdBy || 'Unknown', 
          firstName: '', 
          lastName: '' 
        };
      }
      // Normalize ID - ensure both _id and id are available
      if (workshop._id && !workshop.id) {
        workshop.id = workshop._id.toString();
      }
      return workshop;
    });

    res.status(200).json({
      success: true,
      workshops: processedWorkshops,
      total: processedWorkshops.length
    });
  } catch (err) {
    console.error('Error fetching pending workshops:', err);
    res.status(500).json({ message: 'Server error fetching pending workshops' });
  }
};

// Approve and publish a workshop (Events Office)
const approveWorkshop = async (req, res) => {
  try {
    const { workshopId } = req.params;

    if (!workshopId || workshopId === 'undefined') {
      return res.status(400).json({ message: 'Workshop ID is required' });
    }

    // Validate workshop ID format
    if (!mongoose.Types.ObjectId.isValid(workshopId)) {
      return res.status(400).json({ message: 'Invalid workshop ID format' });
    }

    // Get the workshop
    const workshop = await Workshop.findById(workshopId);

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    if (workshop.status !== 'pending') {
      return res.status(400).json({ 
        message: `Workshop is already ${workshop.status}. Only pending workshops can be approved.` 
      });
    }

    // Get the Events Office user who approved this
    let approvedBy = null;
    if (req.user && req.user._id) {
      // Check if it's a hardcoded account (starts with zeros) or a real ObjectId
      const userIdStr = req.user._id.toString();
      if (userIdStr.startsWith('00000000000000000000000')) {
        // This is a hardcoded account, use the _id directly
        approvedBy = req.user._id;
      } else {
        // Real database user, use the _id
        approvedBy = req.user._id;
      }
    } else if (req.user && req.user.email) {
      const eventOfficeUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['event_office', 'admin'] } 
      });
      if (eventOfficeUser) {
        approvedBy = eventOfficeUser._id;
      } else {
        // Check if it's a hardcoded account
        const { HARDCODED_ADMINS } = require('../middleware/sessionStore');
        if (HARDCODED_ADMINS[req.user.email] && 
            (HARDCODED_ADMINS[req.user.email].role === 'event_office' || 
             HARDCODED_ADMINS[req.user.email].role === 'admin')) {
          approvedBy = HARDCODED_ADMINS[req.user.email]._id;
        }
      }
    }

    if (!approvedBy) {
      return res.status(401).json({ 
        message: 'Unable to identify event office user' 
      });
    }

    // Determine final status based on dates
    const now = new Date();
    let finalStatus = 'approved';
    if (workshop.startDate <= now && workshop.endDate >= now) {
      finalStatus = 'ongoing';
    } else if (workshop.startDate > now) {
      finalStatus = 'upcoming';
    } else if (workshop.endDate < now) {
      finalStatus = 'completed';
    }

    // Store old status to check if we need to send certificates
    const oldStatus = workshop.status;
    
    // Update workshop status
    workshop.status = finalStatus;
    workshop.approvedBy = approvedBy;
    workshop.approvedAt = new Date();
    await workshop.save();

    // If workshop is now completed and wasn't before, send certificates
    if (finalStatus === 'completed' && oldStatus !== 'completed') {
      try {
        // Get all registered participants who attended or are registered
        const registrations = await EventRegistration.find({
          eventType: 'workshop',
          eventId: workshop._id,
          status: { $in: ['registered', 'attended'] }
        }).populate('registeredBy', 'firstName lastName email');

        // Send certificate email to each participant
        for (const registration of registrations) {
          if (registration.registeredBy && registration.registeredBy.email) {
            const userName = `${registration.registeredBy.firstName} ${registration.registeredBy.lastName || ''}`.trim();
            await sendCertificateEmail(
              registration.registeredBy.email,
              userName,
              workshop.name,
              workshop.startDate,
              workshop.endDate
            );
            console.log(`✅ Certificate email sent to ${registration.registeredBy.email} for workshop: ${workshop.name}`);
          }
        }
      } catch (certErr) {
        console.error('Error sending certificate emails:', certErr);
        // Don't fail the approval if certificate sending fails
      }
    }

    // Create notification for the professor
    try {
      const notification = new Notification({
        userId: workshop.createdBy,
        type: 'workshop_approved',
        title: 'Workshop Approved',
        message: `Your workshop "${workshop.name}" has been approved and published.`,
        relatedEntityType: 'workshop',
        relatedEntityId: workshop._id
      });
      await notification.save();
      console.log(`✅ Notification created for workshop approval: ${workshop.name}`);
    } catch (notifErr) {
      console.error('Error creating approval notification:', notifErr);
      // Don't fail the approval if notification fails
    }

    // Notify all users about the newly published workshop
    if (oldStatus === 'pending') {
      try {
        await sendNotificationsToUsers(
          ['student', 'staff', 'ta', 'professor', 'event_office'],
          'new_event',
          'New Workshop Available',
          `The workshop "${workshop.name}" is now open for registration.`,
          'workshop',
          workshop._id
        );
      } catch (notifErr) {
        console.error('Error sending new workshop notifications:', notifErr);
      }
    }

    console.log(`✅ Workshop approved: ${workshop.name} by ${req.user.email}, status: ${finalStatus}`);

    res.status(200).json({
      success: true,
      message: 'Workshop approved and published successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        status: workshop.status,
        approvedAt: workshop.approvedAt
      }
    });

  } catch (err) {
    console.error('Error approving workshop:', err);
    res.status(500).json({ message: 'Server error during workshop approval' });
  }
};

// Request edits for a workshop (Events Office)
const requestEdits = async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { editRequestReason } = req.body;

    if (!workshopId) {
      return res.status(400).json({ message: 'Workshop ID is required' });
    }

    // Get the workshop
    const workshop = await Workshop.findById(workshopId);

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    if (workshop.status !== 'pending') {
      return res.status(400).json({ 
        message: `Workshop is already ${workshop.status}. Only pending workshops can have edits requested.` 
      });
    }

    // Get the Events Office user who requested edits
    let editRequestedBy = null;
    if (req.user && req.user._id) {
      // Check if it's a hardcoded account (starts with zeros) or a real ObjectId
      const userIdStr = req.user._id.toString();
      if (userIdStr.startsWith('00000000000000000000000')) {
        // This is a hardcoded account, use the _id directly
        editRequestedBy = req.user._id;
      } else {
        // Real database user, use the _id
        editRequestedBy = req.user._id;
      }
    } else if (req.user && req.user.email) {
      const eventOfficeUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['event_office', 'admin'] } 
      });
      if (eventOfficeUser) {
        editRequestedBy = eventOfficeUser._id;
      } else {
        // Check if it's a hardcoded account
        const { HARDCODED_ADMINS } = require('../middleware/sessionStore');
        if (HARDCODED_ADMINS[req.user.email] && 
            (HARDCODED_ADMINS[req.user.email].role === 'event_office' || 
             HARDCODED_ADMINS[req.user.email].role === 'admin')) {
          editRequestedBy = HARDCODED_ADMINS[req.user.email]._id;
        }
      }
    }

    if (!editRequestedBy) {
      return res.status(401).json({ 
        message: 'Unable to identify event office user' 
      });
    }

    // Update workshop status and edit request fields
    workshop.status = 'edit_requested';
    workshop.editRequestedBy = editRequestedBy;
    workshop.editRequestedAt = new Date();
    workshop.editRequestReason = editRequestReason ? editRequestReason.trim() : '';
    await workshop.save();

    console.log(`📝 Edit requested for workshop: ${workshop.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Edit request submitted successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        status: workshop.status,
        editRequestedAt: workshop.editRequestedAt,
        editRequestReason: workshop.editRequestReason
      }
    });

  } catch (err) {
    console.error('Error requesting edits for workshop:', err);
    res.status(500).json({ message: 'Server error during edit request' });
  }
};

// Reject a workshop (Events Office)
const rejectWorkshop = async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { rejectionReason } = req.body;

    if (!workshopId) {
      return res.status(400).json({ message: 'Workshop ID is required' });
    }

    // Get the workshop
    const workshop = await Workshop.findById(workshopId);

    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    if (workshop.status !== 'pending') {
      return res.status(400).json({ 
        message: `Workshop is already ${workshop.status}. Only pending workshops can be rejected.` 
      });
    }

    // Get the Events Office user who rejected this
    let rejectedBy = null;
    if (req.user && req.user._id) {
      // Check if it's a hardcoded account (starts with zeros) or a real ObjectId
      const userIdStr = req.user._id.toString();
      if (userIdStr.startsWith('00000000000000000000000')) {
        // This is a hardcoded account, use the _id directly
        rejectedBy = req.user._id;
      } else {
        // Real database user, use the _id
        rejectedBy = req.user._id;
      }
    } else if (req.user && req.user.email) {
      const eventOfficeUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['event_office', 'admin'] } 
      });
      if (eventOfficeUser) {
        rejectedBy = eventOfficeUser._id;
      } else {
        // Check if it's a hardcoded account
        const { HARDCODED_ADMINS } = require('../middleware/sessionStore');
        if (HARDCODED_ADMINS[req.user.email] && 
            (HARDCODED_ADMINS[req.user.email].role === 'event_office' || 
             HARDCODED_ADMINS[req.user.email].role === 'admin')) {
          rejectedBy = HARDCODED_ADMINS[req.user.email]._id;
        }
      }
    }

    if (!rejectedBy) {
      return res.status(401).json({ 
        message: 'Unable to identify event office user' 
      });
    }

    // Update workshop status
    workshop.status = 'rejected';
    workshop.rejectedBy = rejectedBy;
    workshop.rejectedAt = new Date();
    workshop.rejectionReason = rejectionReason ? rejectionReason.trim() : '';
    await workshop.save();

    // Create notification for the professor
    try {
      const rejectionMessage = rejectionReason 
        ? `Your workshop "${workshop.name}" has been rejected. Reason: ${rejectionReason}`
        : `Your workshop "${workshop.name}" has been rejected.`;
      
      const notification = new Notification({
        userId: workshop.createdBy,
        type: 'workshop_rejected',
        title: 'Workshop Rejected',
        message: rejectionMessage,
        relatedEntityType: 'workshop',
        relatedEntityId: workshop._id
      });
      await notification.save();
      console.log(`✅ Notification created for workshop rejection: ${workshop.name}`);
    } catch (notifErr) {
      console.error('Error creating rejection notification:', notifErr);
      // Don't fail the rejection if notification fails
    }

    console.log(`❌ Workshop rejected: ${workshop.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Workshop rejected successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        status: workshop.status,
        rejectedAt: workshop.rejectedAt
      }
    });

  } catch (err) {
    console.error('Error rejecting workshop:', err);
    res.status(500).json({ message: 'Server error during workshop rejection' });
  }
};

// Delete a workshop (Event Office/Admin only, if no registrations)
const deleteWorkshop = async (req, res) => {
  try {
    const { workshopId } = req.params;

    if (!workshopId) {
      return res.status(400).json({ message: 'Workshop ID is required' });
    }

    // Get the workshop
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    // Check if there are any registrations
    const registrationCount = await EventRegistration.countDocuments({ 
      eventType: 'workshop',
      eventId: workshopId
    });
    if (registrationCount > 0) {
      return res.status(400).json({ 
        message: `Cannot delete workshop. There are ${registrationCount} registration(s) for this workshop.` 
      });
    }

    // Delete the workshop
    await Workshop.findByIdAndDelete(workshopId);

    console.log(`🗑️ Workshop deleted: ${workshop.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Workshop deleted successfully',
      deletedWorkshop: {
        id: workshop._id,
        name: workshop.name
      }
    });

  } catch (err) {
    console.error('Error deleting workshop:', err);
    res.status(500).json({ message: 'Server error during workshop deletion' });
  }
};

// Get all workshops created by the current professor
const getMyWorkshops = async (req, res) => {
  try {
    // Get the current user ID
    let currentUserId = null;
    if (req.user && req.user._id) {
      currentUserId = req.user._id;
    } else if (req.user && req.user.email) {
      const professorUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['professor', 'admin'] } 
      });
      if (professorUser) {
        currentUserId = professorUser._id;
      }
    }

    if (!currentUserId) {
      return res.status(401).json({ 
        message: 'Unable to identify professor user' 
      });
    }

    // Find all workshops created by this professor
    const workshops = await Workshop.find({ createdBy: currentUserId })
      .populate('createdBy', 'firstName lastName email')
      .populate('editRequestedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('rejectedBy', 'firstName lastName email')
      .sort({ createdAt: -1 }) // Newest first
      .lean();

    // Handle populate failures and normalize IDs
    const processedWorkshops = workshops.map(workshop => {
      if (!workshop.createdBy || typeof workshop.createdBy === 'string') {
        workshop.createdBy = { 
          email: workshop.createdBy || 'Unknown', 
          firstName: '', 
          lastName: '' 
        };
      }
      // Normalize ID - ensure both _id and id are available
      if (workshop._id && !workshop.id) {
        workshop.id = workshop._id.toString();
      }
      return workshop;
    });

    res.status(200).json({
      success: true,
      workshops: processedWorkshops,
      total: processedWorkshops.length
    });
  } catch (err) {
    console.error('Error fetching professor workshops:', err);
    res.status(500).json({ message: 'Server error fetching workshops' });
  }
};

// Update/edit a workshop (Professor only, only if created by the same professor)
const updateWorkshop = async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { 
      name, 
      location, 
      startDate, 
      endDate, 
      description, 
      fullAgenda, 
      facultyResponsible, 
      participatingProfessors, 
      requiredBudget, 
      fundingSource, 
      extraRequiredResources, 
      capacity, 
      registrationDeadline,
      price
    } = req.body;

    // Validate workshop ID
    if (!workshopId || !mongoose.Types.ObjectId.isValid(workshopId)) {
      return res.status(400).json({ message: 'Invalid workshop ID format' });
    }

    // Find the workshop
    const workshop = await Workshop.findById(workshopId);
    if (!workshop) {
      return res.status(404).json({ message: 'Workshop not found' });
    }

    // Get the current user ID
    let currentUserId = null;
    if (req.user && req.user._id) {
      currentUserId = req.user._id;
    } else if (req.user && req.user.email) {
      const professorUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['professor', 'admin'] } 
      });
      if (professorUser) {
        currentUserId = professorUser._id;
      }
    }

    if (!currentUserId) {
      return res.status(401).json({ 
        message: 'Unable to identify professor user' 
      });
    }

    // Check if the workshop was created by the current professor
    // Handle both ObjectId and string comparisons
    const workshopCreatorId = workshop.createdBy.toString();
    const currentUserIdStr = currentUserId.toString();
    
    if (workshopCreatorId !== currentUserIdStr) {
      return res.status(403).json({ 
        message: 'Access denied. You can only edit workshops that you created.' 
      });
    }

    // Validate required fields
    if (!name || !location || !startDate || !endDate || !description || !fullAgenda || 
        !facultyResponsible || !requiredBudget || !fundingSource || !capacity || !registrationDeadline) {
      return res.status(400).json({ 
        message: 'All required fields must be provided: name, location, startDate, endDate, description, fullAgenda, facultyResponsible, requiredBudget, fundingSource, capacity, registrationDeadline' 
      });
    }

    // Validate location
    if (!['GUC Cairo', 'GUC Berlin'].includes(location)) {
      return res.status(400).json({ 
        message: 'Location must be either "GUC Cairo" or "GUC Berlin"' 
      });
    }

    // Validate funding source
    if (!['external', 'GUC'].includes(fundingSource)) {
      return res.status(400).json({ 
        message: 'Funding source must be either "external" or "GUC"' 
      });
    }

    // Validate budget
    if (requiredBudget < 0) {
      return res.status(400).json({ 
        message: 'Required budget must be a positive number' 
      });
    }

    // Validate price if provided
    if (price !== undefined && price < 0) {
      return res.status(400).json({ 
        message: 'Price must be a positive number' 
      });
    }

    // Validate capacity
    if (capacity < 1) {
      return res.status(400).json({ 
        message: 'Capacity must be at least 1' 
      });
    }

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Validate date logic
    if (end <= start) {
      return res.status(400).json({ 
        message: 'End date must be after start date' 
      });
    }

    if (deadline >= start) {
      return res.status(400).json({ 
        message: 'Registration deadline must be before the workshop start date' 
      });
    }

    if (deadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline cannot be in the past' 
      });
    }

    // Process participating professors (can be string or array)
    let professorsArray = [];
    if (participatingProfessors) {
      if (Array.isArray(participatingProfessors)) {
        professorsArray = participatingProfessors.filter(p => p && p.trim());
      } else if (typeof participatingProfessors === 'string') {
        // Split by comma or newline
        professorsArray = participatingProfessors
          .split(/[,\n]/)
          .map(p => p.trim())
          .filter(p => p);
      }
    }

    // Update workshop fields
    workshop.name = name.trim();
    workshop.location = location;
    workshop.startDate = start;
    workshop.endDate = end;
    workshop.description = description.trim();
    workshop.fullAgenda = fullAgenda.trim();
    workshop.facultyResponsible = facultyResponsible.trim();
    workshop.participatingProfessors = professorsArray;
    workshop.requiredBudget = parseFloat(requiredBudget);
    workshop.fundingSource = fundingSource;
    workshop.extraRequiredResources = extraRequiredResources ? extraRequiredResources.trim() : '';
    workshop.capacity = parseInt(capacity);
    workshop.registrationDeadline = deadline;
    
    // Update price if provided
    if (price !== undefined && price !== null && price !== '') {
      const priceNum = parseFloat(price);
      if (!isNaN(priceNum) && priceNum >= 0) {
        workshop.price = priceNum;
      }
    }

    // Store old status to check if we need to send certificates
    const oldStatus = workshop.status;
    
    // Determine new status based on dates
    // Reuse the 'now' variable declared earlier in the function
    let newStatus = workshop.status;
    if (workshop.status !== 'pending' && workshop.status !== 'rejected' && workshop.status !== 'edit_requested') {
      if (workshop.startDate <= now && workshop.endDate >= now) {
        newStatus = 'ongoing';
      } else if (workshop.startDate > now) {
        newStatus = 'upcoming';
      } else if (workshop.endDate < now) {
        newStatus = 'completed';
      }
    }

    // If workshop was in 'edit_requested' status, reset to 'pending' after editing
    if (workshop.status === 'edit_requested') {
      newStatus = 'pending';
      // Clear edit request fields
      workshop.editRequestedBy = null;
      workshop.editRequestedAt = null;
      workshop.editRequestReason = null;
    }

    workshop.status = newStatus;
    await workshop.save();

    // If workshop is now completed and wasn't before, send certificates
    if (newStatus === 'completed' && oldStatus !== 'completed') {
      try {
        // Get all registered participants who attended or are registered
        const registrations = await EventRegistration.find({
          eventType: 'workshop',
          eventId: workshop._id,
          status: { $in: ['registered', 'attended'] }
        }).populate('registeredBy', 'firstName lastName email');

        // Send certificate email to each participant
        for (const registration of registrations) {
          if (registration.registeredBy && registration.registeredBy.email) {
            const userName = `${registration.registeredBy.firstName} ${registration.registeredBy.lastName || ''}`.trim();
            await sendCertificateEmail(
              registration.registeredBy.email,
              userName,
              workshop.name,
              workshop.startDate,
              workshop.endDate
            );
            console.log(`✅ Certificate email sent to ${registration.registeredBy.email} for workshop: ${workshop.name}`);
          }
        }
      } catch (certErr) {
        console.error('Error sending certificate emails:', certErr);
        // Don't fail the update if certificate sending fails
      }
    }

    console.log(`✅ Workshop updated: ${workshop.name} by ${req.user.email}`);

    res.status(200).json({
      success: true,
      message: 'Workshop updated successfully',
      workshop: {
        id: workshop._id,
        name: workshop.name,
        location: workshop.location,
        startDate: workshop.startDate,
        endDate: workshop.endDate,
        description: workshop.description,
        fullAgenda: workshop.fullAgenda,
        facultyResponsible: workshop.facultyResponsible,
        participatingProfessors: workshop.participatingProfessors,
        requiredBudget: workshop.requiredBudget,
        fundingSource: workshop.fundingSource,
        extraRequiredResources: workshop.extraRequiredResources,
        capacity: workshop.capacity,
        registrationDeadline: workshop.registrationDeadline,
        price: workshop.price,
        status: workshop.status
      }
    });

  } catch (err) {
    console.error('Error updating workshop:', err);
    res.status(500).json({ message: 'Server error during workshop update' });
  }
};

// Get workshop participants (Professor only, only for workshops they created)
const getWorkshopParticipants = async (req, res) => {
  try {
    const { workshopId } = req.params;

    if (!workshopId || !mongoose.Types.ObjectId.isValid(workshopId)) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid workshop ID' 
      });
    }

    // Get the current user ID
    let currentUserId = null;
    if (req.user && req.user._id) {
      currentUserId = req.user._id;
    } else if (req.user && req.user.email) {
      const professorUser = await User.findOne({ 
        email: req.user.email, 
        role: { $in: ['professor', 'admin'] } 
      });
      if (professorUser) {
        currentUserId = professorUser._id;
      }
    }

    if (!currentUserId) {
      return res.status(401).json({ 
        success: false,
        message: 'Unable to identify professor user' 
      });
    }

    // Get the workshop and verify the professor created it
    const workshop = await Workshop.findById(workshopId);

    if (!workshop) {
      return res.status(404).json({ 
        success: false,
        message: 'Workshop not found' 
      });
    }

    // Verify the professor created this workshop
    if (workshop.createdBy.toString() !== currentUserId.toString()) {
      return res.status(403).json({ 
        success: false,
        message: 'You are not authorized to view participants for this workshop' 
      });
    }

    // Get all registrations for this workshop
    const registrations = await EventRegistration.find({
      eventType: 'workshop',
      eventId: workshopId,
      status: { $in: ['registered', 'attended'] } // Active registrations
    })
      .populate('registeredBy', 'firstName lastName email')
      .sort({ registeredAt: -1 }) // Newest first
      .lean();

    // Format participants data
    const participants = registrations.map(reg => ({
      id: reg._id,
      name: reg.registeredBy && reg.registeredBy.firstName
        ? `${reg.registeredBy.firstName} ${reg.registeredBy.lastName || ''}`.trim()
        : reg.registrantName,
      email: reg.registeredBy && reg.registeredBy.email 
        ? reg.registeredBy.email 
        : reg.registrantEmail,
      studentId: reg.registrantId,
      role: reg.registrantRole,
      status: reg.status,
      paymentStatus: reg.paymentStatus,
      registeredAt: reg.registeredAt
    }));

    // Calculate remaining spots
    const registeredCount = registrations.length;
    const remainingSpots = Math.max(0, workshop.capacity - registeredCount);

    res.status(200).json({
      success: true,
      workshop: {
        id: workshop._id,
        name: workshop.name,
        capacity: workshop.capacity,
        registeredCount: registeredCount,
        remainingSpots: remainingSpots
      },
      participants: participants,
      total: participants.length
    });

  } catch (err) {
    console.error('Error fetching workshop participants:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error fetching workshop participants' 
    });
  }
};

module.exports = {
  createWorkshop,
  getPendingWorkshops,
  approveWorkshop,
  rejectWorkshop,
  requestEdits,
  deleteWorkshop,
  getMyWorkshops,
  updateWorkshop,
  getWorkshopParticipants
};

