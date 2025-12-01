const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const Bazaar = require('../models/Bazaar');
const Vendor = require('../models/Vendor');
const { calculateBazaarFee } = require('../utils/feeCalculator');
const { sendVendorApplicationAcceptedEmail, sendVendorApplicationRejectedEmail, sendVendorQRCodesEmail } = require('../utils/emailService');
const QRCode = require('qrcode');
const { sendNotificationsToUsers } = require('../utils/notificationHelper');

// Apply to join a bazaar
const applyToBazaar = async (req, res) => {
  try {
    const { bazaarId } = req.params;
    const { boothSize, attendees } = req.body;
    const vendorId = req.user._id;

    // Validate required fields
    if (!boothSize || !attendees) {
      return res.status(400).json({ 
        message: 'Booth size and attendees are required' 
      });
    }

    // Validate booth size
    if (!['2x2', '4x4'].includes(boothSize)) {
      return res.status(400).json({ 
        message: 'Booth size must be either "2x2" or "4x4"' 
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
          message: 'Each attendee must have both name and email' 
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

    // Check if bazaar exists
    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({ message: 'Bazaar not found' });
    }

    // Check if bazaar is still accepting applications (registration deadline not passed)
    const now = new Date();
    if (bazaar.registrationDeadline < now) {
      return res.status(400).json({ 
        message: 'Registration deadline has passed for this bazaar' 
      });
    }

    // Check if bazaar is cancelled
    if (bazaar.status === 'cancelled') {
      return res.status(400).json({ 
        message: 'This bazaar has been cancelled' 
      });
    }

    // Check if vendor exists
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    // Check for duplicate application
    const existingApplication = await VendorBazaarApplication.findOne({
      bazaarId: bazaarId,
      vendorId: vendorId
    });

    if (existingApplication) {
      return res.status(400).json({ 
        message: 'You have already applied to this bazaar' 
      });
    }

    // Create application
    const application = new VendorBazaarApplication({
      bazaarId: bazaarId,
      vendorId: vendorId,
      boothSize: boothSize,
      attendees: attendees.map(att => ({
        name: att.name.trim(),
        email: att.email.toLowerCase().trim(),
        idDocument: att.idDocument // Base64 encoded ID document
      })),
      status: 'pending'
    });

    await application.save();

    // Send notification to event office and admin about pending vendor request
    try {
      await sendNotificationsToUsers(
        ['event_office', 'admin'],
        'vendor_application_pending',
        'New Vendor Application - Bazaar',
        `A new vendor application has been submitted by ${vendor.companyName} for the bazaar "${bazaar.name}". Please review.`,
        'bazaar_application',
        application._id
      );
    } catch (notifErr) {
      console.error('Error sending vendor application notification:', notifErr);
      // Don't fail the application if notification fails
    }

    console.log(`✅ Bazaar application submitted: ${vendor.companyName} for ${bazaar.name}`);

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully! Please wait for approval.',
      application: {
        id: application._id,
        bazaarName: bazaar.name,
        boothSize: application.boothSize,
        attendeesCount: application.attendees.length,
        status: application.status,
        submittedAt: application.createdAt
      }
    });

  } catch (err) {
    console.error('Error submitting bazaar application:', err);
    if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'You have already applied to this bazaar' 
      });
    }
    res.status(500).json({ message: 'Server error during application submission' });
  }
};

// Get vendor's applications
const getMyApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    const applications = await VendorBazaarApplication.find({ vendorId })
      .populate('bazaarId', 'name startDate endDate location status')
      .sort({ createdAt: -1 })
      .lean();

    const formattedApplications = applications.map(app => ({
      id: app._id,
      bazaar: app.bazaarId ? {
        id: app.bazaarId._id,
        name: app.bazaarId.name,
        startDate: app.bazaarId.startDate,
        endDate: app.bazaarId.endDate,
        location: app.bazaarId.location,
        status: app.bazaarId.status
      } : null,
      boothSize: app.boothSize,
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
    console.error('Error fetching vendor applications:', err);
    res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Approve vendor application (Event Office)
const approveApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const approvedBy = req.user._id;

    const application = await VendorBazaarApplication.findById(applicationId)
      .populate('bazaarId')
      .populate('vendorId');

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ 
        message: `Application is already ${application.status}` 
      });
    }

    // Calculate participation fee
    const bazaar = application.bazaarId;
    if (!bazaar) {
      return res.status(404).json({ message: 'Bazaar not found' });
    }

    const participationFee = calculateBazaarFee(
      bazaar.location,
      application.boothSize,
      bazaar.startDate,
      bazaar.endDate
    );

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
        'bazaar',
        bazaar.name,
        participationFee,
        paymentDeadline
      );
    }

    // Generate QR codes for each attendee and email to vendor
    try {
      if (application.attendees && application.attendees.length > 0 && vendor && vendor.email) {
        const attendeesWithQR = await Promise.all(application.attendees.map(async (attendee) => {
          const qrData = {
            type: 'visitor',
            applicationType: 'bazaar',
            applicationId: application._id.toString(),
            attendeeName: attendee.name,
            attendeeEmail: attendee.email,
            eventName: bazaar.name,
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

            return {
              name: attendee.name,
              email: attendee.email,
              qrCode: qrCodeDataURL
            };
          } catch (qrErr) {
            console.error(`Error generating QR for attendee ${attendee.name}:`, qrErr);
            return { name: attendee.name, email: attendee.email, qrCode: null };
          }
        }));

        const qrEmailSent = await sendVendorQRCodesEmail(
          vendor.email,
          vendor.companyName,
          bazaar.name,
          attendeesWithQR
        );

        if (!qrEmailSent) {
          console.warn(`⚠️ Failed to send QR codes email to vendor ${vendor.email} for bazaar ${bazaar.name}`);
        } else {
          console.log(`✅ QR codes emailed to vendor ${vendor.companyName} (${vendor.email}) for bazaar ${bazaar.name}`);
        }
      }
    } catch (qrSendErr) {
      console.error('Error generating/sending QR codes to vendor:', qrSendErr);
      // Do not fail approval if QR sending fails
    }

    console.log(`✅ Vendor application approved: ${vendor?.companyName} for ${bazaar.name}, fee: $${participationFee}`);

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
    console.error('Error approving application:', err);
    res.status(500).json({ message: 'Server error approving application' });
  }
};

// Reject vendor application (Event Office)
const rejectApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { rejectionReason } = req.body;
    const rejectedBy = req.user._id;

    const application = await VendorBazaarApplication.findById(applicationId)
      .populate('bazaarId')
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
    const bazaar = application.bazaarId;
    if (vendor && vendor.email) {
      await sendVendorApplicationRejectedEmail(
        vendor.email,
        vendor.companyName,
        'bazaar',
        bazaar?.name || 'Bazaar',
        rejectionReason || 'No reason provided'
      );
    }

    console.log(`❌ Vendor application rejected: ${vendor?.companyName} for ${bazaar?.name}`);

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
    console.error('Error rejecting application:', err);
    res.status(500).json({ message: 'Server error rejecting application' });
  }
};

// Get all pending applications (Event Office)
const getPendingApplications = async (req, res) => {
  try {
    const applications = await VendorBazaarApplication.find({ status: 'pending' })
      .populate('bazaarId', 'name startDate endDate location status')
      .populate('vendorId', 'companyName email')
      .sort({ createdAt: -1 })
      .lean();

    const formattedApplications = applications.map(app => ({
      id: app._id,
      bazaar: app.bazaarId ? {
        id: app.bazaarId._id,
        name: app.bazaarId.name,
        startDate: app.bazaarId.startDate,
        endDate: app.bazaarId.endDate,
        location: app.bazaarId.location,
        status: app.bazaarId.status
      } : null,
      vendor: app.vendorId ? {
        id: app.vendorId._id,
        companyName: app.vendorId.companyName,
        email: app.vendorId.email
      } : null,
      boothSize: app.boothSize,
      attendees: app.attendees,
      status: app.status,
      createdAt: app.createdAt
    }));

    res.status(200).json({
      success: true,
      applications: formattedApplications,
      total: formattedApplications.length
    });

  } catch (err) {
    console.error('Error fetching pending applications:', err);
    res.status(500).json({ message: 'Server error fetching pending applications' });
  }
};

// Get all vendor applications for bazaars (Event Office/Admin) - all statuses
const getAllBazaarApplications = async (req, res) => {
  try {
    const applications = await VendorBazaarApplication.find({})
      .populate('bazaarId', 'name startDate endDate location status description')
      .populate('vendorId', 'companyName email taxCard logo')
      .populate('approvedBy', 'firstName lastName email')
      .populate('rejectedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    const formattedApplications = applications.map(app => ({
      id: app._id,
      bazaar: app.bazaarId ? {
        id: app.bazaarId._id,
        name: app.bazaarId.name,
        startDate: app.bazaarId.startDate,
        endDate: app.bazaarId.endDate,
        location: app.bazaarId.location,
        status: app.bazaarId.status,
        description: app.bazaarId.description
      } : null,
      vendor: app.vendorId ? {
        id: app.vendorId._id,
        companyName: app.vendorId.companyName,
        email: app.vendorId.email,
        taxCard: app.vendorId.taxCard || null,
        logo: app.vendorId.logo || null
      } : null,
      boothSize: app.boothSize,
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
    console.error('Error fetching all bazaar applications:', err);
    res.status(500).json({ message: 'Server error fetching applications' });
  }
};

// Cancel vendor bazaar application (Vendor only, if not paid)
const cancelBazaarApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const vendorId = req.user._id;

    const application = await VendorBazaarApplication.findById(applicationId)
      .populate('bazaarId')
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

    console.log(`✅ Bazaar application cancelled: ${application.vendorId?.companyName} for ${application.bazaarId?.name}`);

    res.status(200).json({
      success: true,
      message: 'Application cancelled successfully',
      application: {
        id: application._id,
        status: application.status
      }
    });

  } catch (err) {
    console.error('Error cancelling bazaar application:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error cancelling application' 
    });
  }
};

module.exports = {
  applyToBazaar,
  getMyApplications,
  approveApplication,
  rejectApplication,
  getPendingApplications,
  getAllBazaarApplications,
  cancelBazaarApplication
};

