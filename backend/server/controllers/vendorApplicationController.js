const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const VendorBoothApplication = require('../models/VendorBoothApplication');
const Vendor = require('../models/Vendor');
const Bazaar = require('../models/Bazaar');
const QRCode = require('qrcode');
const { sendVendorQRCodesEmail } = require('../utils/emailService');
const mongoose = require('mongoose');

/**
 * Get all vendor applications (pending or rejected) for upcoming bazaars/booth setups
 */
const getMyApplications = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Get all bazaar applications (pending or rejected)
    const bazaarApplications = await VendorBazaarApplication.find({
      vendorId: vendorId,
      status: { $in: ['pending', 'rejected'] }
    })
      .populate('bazaarId', 'name startDate endDate location status')
      .sort({ createdAt: -1 })
      .lean();

    // Get all booth applications (pending or rejected)
    const boothApplications = await VendorBoothApplication.find({
      vendorId: vendorId,
      status: { $in: ['pending', 'rejected'] }
    })
      .sort({ createdAt: -1 })
      .lean();

    // Filter to only upcoming events
    const now = new Date();
    const upcomingBazaarApps = bazaarApplications.filter(app => {
      if (!app.bazaarId || !app.bazaarId.startDate) return false;
      return new Date(app.bazaarId.startDate) > now;
    });

    const upcomingBoothApps = boothApplications.filter(app => {
      if (!app.startDate) return false;
      return new Date(app.startDate) > now;
    });

    res.status(200).json({
      success: true,
      bazaarApplications: upcomingBazaarApps.map(app => ({
        id: app._id,
        type: 'bazaar',
        bazaar: app.bazaarId ? {
          id: app.bazaarId._id,
          name: app.bazaarId.name,
          startDate: app.bazaarId.startDate,
          endDate: app.bazaarId.endDate,
          location: app.bazaarId.location
        } : null,
        boothSize: app.boothSize,
        status: app.status,
        rejectionReason: app.rejectionReason,
        createdAt: app.createdAt
      })),
      boothApplications: upcomingBoothApps.map(app => ({
        id: app._id,
        type: 'booth',
        boothSize: app.boothSize,
        duration: app.duration,
        location: app.location,
        startDate: app.startDate,
        endDate: app.endDate,
        status: app.status,
        rejectionReason: app.rejectionReason,
        createdAt: app.createdAt
      }))
    });

  } catch (err) {
    console.error('Error fetching vendor applications:', err);
    res.status(500).json({
      success: false,
      message: 'Server error fetching applications'
    });
  }
};

/**
 * Send QR codes to vendor for registered visitors
 */
const sendQRCodesToVendor = async (req, res) => {
  try {
    const { applicationId, applicationType } = req.params; // applicationType: 'bazaar' or 'booth'
    const vendorId = req.user._id;

    let application;
    let eventName;
    let attendees;

    if (applicationType === 'bazaar') {
      application = await VendorBazaarApplication.findById(applicationId)
        .populate('bazaarId', 'name startDate endDate')
        .populate('vendorId', 'companyName email');
      
      if (!application) {
        return res.status(404).json({
          success: false,
          message: 'Bazaar application not found'
        });
      }

      // Verify vendor owns this application
      if (application.vendorId._id.toString() !== vendorId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view QR codes for your own applications'
        });
      }

      // Check if application is approved
      if (application.status !== 'approved') {
        return res.status(400).json({
          success: false,
          message: 'QR codes are only available for approved applications'
        });
      }

      eventName = application.bazaarId.name;
      attendees = application.attendees;
    } else if (applicationType === 'booth') {
      application = await VendorBoothApplication.findById(applicationId)
        .populate('vendorId', 'companyName email');
      
      if (!application) {
        return res.status(404).json({
          success: false,
          message: 'Booth application not found'
        });
      }

      // Verify vendor owns this application
      if (application.vendorId._id.toString() !== vendorId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view QR codes for your own applications'
        });
      }

      // Check if application is approved
      if (application.status !== 'approved') {
        return res.status(400).json({
          success: false,
          message: 'QR codes are only available for approved applications'
        });
      }

      eventName = `Booth Setup - ${application.location}`;
      attendees = application.attendees;
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid application type. Must be "bazaar" or "booth"'
      });
    }

    // Generate QR codes for each attendee
    const attendeesWithQR = await Promise.all(attendees.map(async (attendee) => {
      const qrData = {
        type: 'visitor',
        applicationType: applicationType,
        applicationId: applicationId.toString(),
        attendeeName: attendee.name,
        attendeeEmail: attendee.email,
        eventName: eventName,
        generatedAt: new Date().toISOString()
      };

      try {
        const qrCodeDataURL = await QRCode.toDataURL(JSON.stringify(qrData), {
          errorCorrectionLevel: 'M',
          type: 'image/png',
          quality: 0.92,
          margin: 1,
          color: {
            dark: '#000000',
            light: '#FFFFFF'
          },
          width: 300
        });

        return {
          name: attendee.name,
          email: attendee.email,
          qrCode: qrCodeDataURL
        };
      } catch (qrErr) {
        console.error(`Error generating QR code for ${attendee.name}:`, qrErr);
        return {
          name: attendee.name,
          email: attendee.email,
          qrCode: null
        };
      }
    }));

    // Send email to vendor with QR codes
    const vendor = application.vendorId;
    const emailSent = await sendVendorQRCodesEmail(
      vendor.email,
      vendor.companyName,
      eventName,
      attendeesWithQR
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send QR codes email'
      });
    }

    console.log(`✅ QR codes sent to vendor ${vendor.companyName} for ${eventName}`);

    res.status(200).json({
      success: true,
      message: 'QR codes sent successfully to your email',
      attendeesCount: attendeesWithQR.length
    });

  } catch (err) {
    console.error('Error sending QR codes to vendor:', err);
    res.status(500).json({
      success: false,
      message: 'Server error sending QR codes'
    });
  }
};

module.exports = {
  getMyApplications,
  sendQRCodesToVendor
};

