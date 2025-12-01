const QRCode = require('qrcode');
const Bazaar = require('../models/Bazaar');
const mongoose = require('mongoose');

/**
 * Generate QR code for external visitors to bazaars and career fairs
 * Event Office only
 */
const generateQRCode = async (req, res) => {
  try {
    const { bazaarId } = req.params;
    const { visitorName, visitorEmail, visitorPhone } = req.body;

    // Validate bazaar ID
    if (!mongoose.Types.ObjectId.isValid(bazaarId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bazaar ID format'
      });
    }

    // Find the bazaar
    const bazaar = await Bazaar.findById(bazaarId);
    if (!bazaar) {
      return res.status(404).json({
        success: false,
        message: 'Bazaar not found'
      });
    }

    // Validate required fields
    if (!visitorName || !visitorEmail) {
      return res.status(400).json({
        success: false,
        message: 'Visitor name and email are required'
      });
    }

    // Create QR code data
    const qrData = {
      type: 'external_visitor',
      bazaarId: bazaarId.toString(),
      bazaarName: bazaar.name,
      visitorName: visitorName.trim(),
      visitorEmail: visitorEmail.trim().toLowerCase(),
      visitorPhone: visitorPhone ? visitorPhone.trim() : null,
      generatedAt: new Date().toISOString(),
      generatedBy: req.user._id ? req.user._id.toString() : null
    };

    // Generate QR code as data URL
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

    console.log(`✅ QR code generated for external visitor: ${visitorName} (${visitorEmail}) for bazaar: ${bazaar.name}`);

    res.status(200).json({
      success: true,
      message: 'QR code generated successfully',
      qrCode: qrCodeDataURL,
      visitorInfo: {
        name: visitorName,
        email: visitorEmail,
        phone: visitorPhone || null,
        bazaarName: bazaar.name,
        bazaarId: bazaarId
      }
    });

  } catch (err) {
    console.error('Error generating QR code:', err);
    res.status(500).json({
      success: false,
      message: 'Server error generating QR code'
    });
  }
};

module.exports = {
  generateQRCode
};

