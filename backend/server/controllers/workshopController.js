const Workshop = require('../models/Workshop');
const notificationController = require('./notificationController');
const User = require('../models/User');
const { sendCertificateEmail } = require('../utils/emailService');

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

// Send certificate emails for finished workshops
exports.sendCertificateEmailsForFinishedWorkshops = async () => {
  try {
    const today = new Date();
    
    // Find workshops that ended yesterday or earlier but certificates not sent
    const finishedWorkshops = await Workshop.find({
      endDate: { $lt: today },
      certificateSent: { $ne: true },
      status: { $in: ['approved', 'published'] }
    });

    let totalCertificatesSent = 0;

    for (const workshop of finishedWorkshops) {
      console.log(`📧 Processing certificates for workshop: ${workshop.name}`);
      console.log(`👥 Registered users:`, workshop.registeredUsers);
      
      // Get user details for each registered user
      for (const userId of workshop.registeredUsers) {
        try {
          const user = await User.findById(userId).select('email firstName lastName');
          if (!user || !user.email) {
            console.log(`❌ Skipping - No user found or no email for user ID: ${userId}`);
            continue;
          }
          
          console.log(`🔧 Sending certificate email to: ${user.email}`);
          await sendCertificateEmail(
            user.email,
            `${user.firstName} ${user.lastName}`,
            workshop.name,
            workshop.startDate,
            workshop.endDate
          );
          totalCertificatesSent++;
          console.log(`✅ Certificate sent to: ${user.email}`);
        } catch (emailError) {
          console.error(`❌ Failed to send certificate to user ${userId}:`, emailError);
        }
      }
      
      // Mark workshop as having certificates sent
      workshop.certificateSent = true;
      await workshop.save();
    }

    console.log(`🎓 Total certificates sent: ${totalCertificatesSent} for ${finishedWorkshops.length} workshops`);
    return totalCertificatesSent;
  } catch (error) {
    console.error('❌ Error in certificate email process:', error);
    throw error;
  }
};

// Manual trigger for certificates (for testing)
exports.manualSendCertificates = async (req, res) => {
  try {
    const count = await exports.sendCertificateEmailsForFinishedWorkshops();
    res.json({ 
      success: true, 
      message: `Sent ${count} certificate emails successfully` 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Failed to send certificates',
      error: error.message 
    });
  }
};
