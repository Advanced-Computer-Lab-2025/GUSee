const VendorBoothApplication = require('../models/VendorBoothApplication');
const Vendor = require('../models/Vendor');
const { calculateBoothFee } = require('../utils/feeCalculator');
const { sendVendorApplicationAcceptedEmail, sendVendorApplicationRejectedEmail, sendVendorQRCodesEmail } = require('../utils/emailService');
const QRCode = require('qrcode');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');

// Apply for a booth in platform
const applyForBooth = async (req, res) => {
  try {
    const { boothSize, duration, location, locationCoordinates, startDate, attendees } = req.body;
    const vendorId = req.user._id;

    // Validate required fields
    if (!boothSize || !duration || !location || !startDate || !attendees) {
      return res.status(400).json({ 
        message: 'All fields are required: boothSize, duration, location, startDate, attendees' 
      });
    }

    // Validate booth size
    if (!['2x2', '4x4'].includes(boothSize)) {
      return res.status(400).json({ 
        message: 'Booth size must be either "2x2" or "4x4"' 
      });
    }

    // Validate duration (1-4 weeks)
    const durationWeeks = parseInt(duration, 10);
    if (isNaN(durationWeeks) || durationWeeks < 1 || durationWeeks > 4) {
      return res.status(400).json({ 
        message: 'Duration must be between 1 and 4 weeks' 
      });
    }

    // Validate attendees
    if (!Array.isArray(attendees) || attendees.length === 0) {
      return res.status(400).json({ 
        message: 'At least one attendee is required' 
      });
    }

    if (attendees.length > 5) {
      return res.status(400).json({ 
        message: 'Maximum 5 attendees allowed' 
      });
    }

    // Validate each attendee
    for (const attendee of attendees) {
      if (!attendee.name || !attendee.email) {
        return res.status(400).json({ 
          message: 'Each attendee must have a name and email' 
        });
      }

      if (!attendee.idDocument) {
        return res.status(400).json({ 
          message: 'ID document is required for each attendee' 
        });
      }

      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(attendee.email)) {
        return res.status(400).json({ 
          message: `Invalid email format: ${attendee.email}` 
        });
      }
    }

    // Validate start date
    const start = new Date(startDate);
    if (isNaN(start.getTime())) {
      return res.status(400).json({ message: 'Invalid start date format' });
    }

    // Validate start date is not in the past
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    if (start < today) {
      return res.status(400).json({ 
        message: 'Start date cannot be in the past' 
      });
    }

    // Calculate end date (duration weeks from start date)
    const end = new Date(start);
    end.setDate(end.getDate() + (durationWeeks * 7));

    // Check if vendor exists
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    // Allow vendors to apply for multiple booths
    // Removed overlap restriction - vendors can have multiple booths at the same time
    // (e.g., at different locations or with different staff managing them)

    // Calculate participation fee
    const participationFee = calculateBoothFee(location, start, end);

    // Create application
    const application = new VendorBoothApplication({
      vendorId: vendorId,
      boothSize: boothSize,
      duration: durationWeeks,
      location: location.trim(),
      locationCoordinates: locationCoordinates || null,
      startDate: start,
      endDate: end,
      attendees: attendees.map(att => ({
        name: att.name.trim(),
        email: att.email.toLowerCase().trim(),
        idDocument: att.idDocument // Base64 encoded ID document
      })),
      participationFee: participationFee,
      status: 'pending'
    });

    await application.save();

    // Send notification to event office and admin about pending vendor request
    try {
      await sendNotificationsToUsers(
        ['event_office', 'admin'],
        'vendor_application_pending',
        'New Vendor Application - Booth',
        `A new vendor application has been submitted by ${vendor.companyName} for a booth setup at ${location}. Please review.`,
        'bazaar_application', // Reusing this type for booth applications too
        application._id
      );
    } catch (notifErr) {
      console.error('Error sending vendor application notification:', notifErr);
      // Don't fail the application if notification fails
    }

    console.log(`✅ Booth application submitted: ${vendor.companyName} for ${durationWeeks} week(s) at ${location}`);

    res.status(201).json({
      success: true,
      message: 'Booth application submitted successfully! Please wait for approval.',
      application: {
        id: application._id,
        boothSize: application.boothSize,
        duration: application.duration,
        location: application.location,
        startDate: application.startDate,
        endDate: application.endDate,
        attendeesCount: application.attendees.length,
        participationFee: application.participationFee,
        status: application.status,
        submittedAt: application.createdAt
      }
    });

  } catch (err) {
    console.error('Error submitting booth application:', err);
    if (err.message && err.message.includes('Maximum 5 attendees')) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error during application submission' });
  }
};

// Get vendor's booth applications
const getMyBoothApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    const applications = await VendorBoothApplication.find({ vendorId })
      .sort({ createdAt: -1 })
      .lean();

    const formattedApplications = applications.map(app => ({
      id: app._id,
      boothSize: app.boothSize,
      duration: app.duration,
      location: app.location,
      locationCoordinates: app.locationCoordinates,
      startDate: app.startDate,
      endDate: app.endDate,
      attendees: app.attendees,
      status: app.status,
      participationFee: app.participationFee || 0,
      paymentStatus: app.paymentStatus || 'pending',
      paymentDeadline: app.paymentDeadline,
      approvedAt: app.approvedAt,
      rejectedAt: app.rejectedAt,
      rejectionReason: app.rejectionReason,
      createdAt: app.createdAt
    }));

    res.status(200).json({
      success: true,
      applications: formattedApplications,
      total: formattedApplications.length
    });

  } catch (err) {
    console.error('Error fetching booth applications:', err);
    res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Get all vendor booth applications (Event Office/Admin) - all statuses
const getAllBoothApplications = async (req, res) => {
  try {
    const applications = await VendorBoothApplication.find({})
      .populate('vendorId', 'companyName email taxCard logo')
      .populate('approvedBy', 'firstName lastName email')
      .populate('rejectedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const formattedApplications = applications.map(app => ({
      id: app._id,
      vendor: app.vendorId ? {
        id: app.vendorId._id,
        companyName: app.vendorId.companyName,
        email: app.vendorId.email,
        taxCard: app.vendorId.taxCard || null,
        logo: app.vendorId.logo || null
      } : null,
      boothSize: app.boothSize,
      duration: app.duration,
      location: app.location,
      locationCoordinates: app.locationCoordinates,
      startDate: app.startDate,
      endDate: app.endDate,
      attendees: app.attendees, // Includes name, email, and idDocument
      status: app.status,
      participationFee: app.participationFee || 0,
      paymentStatus: app.paymentStatus || 'pending',
      paymentDeadline: app.paymentDeadline,
      approvedBy: app.approvedBy ? {
        id: app.approvedBy._id,
        name: `${app.approvedBy.firstName || ''} ${app.approvedBy.lastName || ''}`.trim(),
        email: app.approvedBy.email
      } : null,
      rejectedBy: app.rejectedBy ? {
        id: app.rejectedBy._id,
        name: `${app.rejectedBy.firstName || ''} ${app.rejectedBy.lastName || ''}`.trim(),
        email: app.rejectedBy.email
      } : null,
      approvedAt: app.approvedAt,
      rejectedAt: app.rejectedAt,
      rejectionReason: app.rejectionReason,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt
    }));

    res.status(200).json({
      success: true,
      applications: formattedApplications,
      total: formattedApplications.length
    });

  } catch (err) {
    console.error('Error fetching all booth applications:', err);
    res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Approve vendor booth application (Event Office/Admin)
const approveBoothApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const approvedBy = req.user._id;

    const application = await VendorBoothApplication.findById(applicationId)
      .populate('vendorId');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ 
        message: `Application is already ${application.status}` 
      });
    }

    // Calculate participation fee (if not already calculated)
    let participationFee = application.participationFee;
    if (!participationFee || participationFee === 0) {
      participationFee = calculateBoothFee(
        application.location,
        application.startDate,
        application.endDate
      );
    }

    // Set payment deadline (3 days from now)
    const paymentDeadline = new Date();
    paymentDeadline.setDate(paymentDeadline.getDate() + 3);

    // Update application
    application.status = 'approved';
    application.approvedBy = approvedBy;
    application.approvedAt = new Date();
    application.participationFee = participationFee;
    application.paymentStatus = 'pending';
    application.paymentDeadline = paymentDeadline;
    await application.save();

    // Send acceptance email
    const vendor = application.vendorId;
    if (vendor && vendor.email) {
      await sendVendorApplicationAcceptedEmail(
        vendor.email,
        vendor.companyName,
        'booth',
        `Booth at ${application.location}`,
        participationFee,
        paymentDeadline
      );
    }

    // Generate QR codes for attendees and email to vendor
    try {
      if (application.attendees && application.attendees.length > 0 && vendor && vendor.email) {
        const attendeesWithQR = await Promise.all(application.attendees.map(async (attendee) => {
          const qrData = {
            type: 'visitor',
            applicationType: 'booth',
            applicationId: application._id.toString(),
            attendeeName: attendee.name,
            attendeeEmail: attendee.email,
            eventName: `Booth at ${application.location}`,
            generatedAt: new Date().toISOString()
          };

          try {
            const qrCodeDataURL = await QRCode.toDataURL(JSON.stringify(qrData), {
              errorCorrectionLevel: 'M',
              type: 'image/png',
              quality: 0.92,
              margin: 1,
              color: { dark: '#000000', light: '#FFFFFF' },
              width: 300
            });

            return { name: attendee.name, email: attendee.email, qrCode: qrCodeDataURL };
          } catch (qrErr) {
            console.error(`Error generating QR for attendee ${attendee.name}:`, qrErr);
            return { name: attendee.name, email: attendee.email, qrCode: null };
          }
        }));

        const qrEmailSent = await sendVendorQRCodesEmail(
          vendor.email,
          vendor.companyName,
          `Booth at ${application.location}`,
          attendeesWithQR
        );

        if (!qrEmailSent) {
          console.warn(`⚠️ Failed to send QR codes email to vendor ${vendor.email} for booth at ${application.location}`);
        } else {
          console.log(`✅ QR codes emailed to vendor ${vendor.companyName} (${vendor.email}) for booth at ${application.location}`);
        }
      }
    } catch (qrSendErr) {
      console.error('Error generating/sending QR codes to vendor (booth):', qrSendErr);
    }

    console.log(`✅ Booth application approved: ${vendor?.companyName} for ${application.location}, fee: $${participationFee}`);

    res.status(200).json({
      success: true,
      message: 'Application approved successfully',
      application: {
        id: application._id,
        status: application.status,
        participationFee: application.participationFee,
        paymentDeadline: application.paymentDeadline,
        paymentStatus: application.paymentStatus
      }
    });

  } catch (err) {
    console.error('Error approving booth application:', err);
    res.status(500).json({ message: 'Server error approving application' });
  }
};

// Reject vendor booth application (Event Office/Admin)
const rejectBoothApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { rejectionReason } = req.body;
    const rejectedBy = req.user._id;

    const application = await VendorBoothApplication.findById(applicationId)
      .populate('vendorId');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ 
        message: `Application is already ${application.status}` 
      });
    }

    // Update application
    application.status = 'rejected';
    application.rejectedBy = rejectedBy;
    application.rejectedAt = new Date();
    application.rejectionReason = rejectionReason || 'No reason provided';
    await application.save();

    // Send rejection email
    const vendor = application.vendorId;
    if (vendor && vendor.email) {
      await sendVendorApplicationRejectedEmail(
        vendor.email,
        vendor.companyName,
        'booth',
        `Booth at ${application.location}`,
        rejectionReason || 'No reason provided'
      );
    }

    console.log(`❌ Booth application rejected: ${vendor?.companyName} for ${application.location}`);

    res.status(200).json({
      success: true,
      message: 'Application rejected successfully',
      application: {
        id: application._id,
        status: application.status,
        rejectionReason: application.rejectionReason
      }
    });

  } catch (err) {
    console.error('Error rejecting booth application:', err);
    res.status(500).json({ message: 'Server error rejecting application' });
  }
};

// Cancel vendor booth application (Vendor only, if not paid)
const cancelBoothApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const vendorId = req.user._id;

    const application = await VendorBoothApplication.findById(applicationId)
      .populate('vendorId');

    if (!application) {
      return res.status(404).json({ 
        success: false,
        message: 'Application not found' 
      });
    }

    // Verify vendor owns this application
    if (application.vendorId._id.toString() !== vendorId.toString()) {
      return res.status(403).json({ 
        success: false,
        message: 'You can only cancel your own applications' 
      });
    }

    // Check if already cancelled
    if (application.status === 'cancelled') {
      return res.status(400).json({ 
        success: false,
        message: 'Application is already cancelled' 
      });
    }

    // Check if payment has been made
    if (application.paymentStatus === 'paid') {
      return res.status(400).json({ 
        success: false,
        message: 'Cannot cancel application. Payment has already been made.' 
      });
    }

    // Update application status to cancelled
    application.status = 'cancelled';
    await application.save();

    console.log(`✅ Booth application cancelled: ${application.vendorId?.companyName} for ${application.location}`);

    res.status(200).json({
      success: true,
      message: 'Application cancelled successfully',
      application: {
        id: application._id,
        status: application.status
      }
    });

  } catch (err) {
    console.error('Error cancelling booth application:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error cancelling application' 
    });
  }
};

module.exports = {
  applyForBooth,
  getMyBoothApplications,
  getAllBoothApplications,
  approveBoothApplication,
  rejectBoothApplication,
  cancelBoothApplication
};

