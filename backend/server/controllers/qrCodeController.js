const QRCode = require('qrcode');
const mongoose = require('mongoose');
const Bazaar = require('../models/Bazaar');
const Trip = require('../models/Trip');
const SpecialEvent = require('../models/SpecialEvent');
const EventRegistration = require('../models/EventRegistration');
const User = require('../models/User');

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

// Generate QR code for trip discount (first-come slots)
const generateTripDiscountQRCode = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { registrationId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID format' });
    }

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({ success: false, message: 'Invalid registration ID format' });
    }

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    const registration = await EventRegistration.findById(registrationId);
    if (!registration || registration.eventType !== 'trip' || registration.eventId.toString() !== tripId) {
      return res.status(404).json({ success: false, message: 'Registration not found for this trip' });
    }

    // Ensure the logged-in user owns this registration
    if (!req.user || registration.registeredBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized to generate discount QR for this registration' });
    }

    if (registration.discountApplied) {
      return res.status(400).json({ success: false, message: 'Discount already applied to this registration' });
    }

    if (!trip.discountActive || trip.discountSlots <= 0) {
      return res.status(400).json({ success: false, message: 'Discount is not available for this trip' });
    }

    if (trip.discountClaimedCount >= trip.discountSlots) {
      return res.status(400).json({ success: false, message: 'All discount slots have been claimed' });
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Generate referral code (unique per registration)
    const referralCode = `REF-${tripId.toString().slice(-6).toUpperCase()}-${registrationId.toString().slice(-6).toUpperCase()}`;

    const qrData = {
      type: 'trip_discount',
      tripId: tripId.toString(),
      registrationId: registrationId.toString(),
      userId: req.user._id.toString(),
      discountPercentage: trip.earlyBirdDiscountPercentage, // 50% for first 4
      generatedAt: new Date().toISOString(),
      verificationCode
    };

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

    // Store referral code in registration for later use
    registration.referralCode = referralCode;
    await registration.save();

    console.log(`✅ Trip discount QR generated for registration ${registrationId} on trip ${trip.name}`);

    res.status(200).json({
      success: true,
      message: 'Discount QR code generated successfully',
      qrCode: qrCodeDataURL,
      qrPayload: JSON.stringify(qrData),
      verificationCode, // returned so UI can prompt for manual entry after scanning
      referralCode, // code this user can share with 1 friend
      discount: {
        percentage: trip.earlyBirdDiscountPercentage, // 50% for early bird
        slotsRemaining: Math.max(0, (trip.discountSlots || 0) - (trip.discountClaimedCount || 0)),
        slotsTotal: trip.discountSlots
      }
    });
  } catch (err) {
    console.error('Error generating trip discount QR code:', err);
    res.status(500).json({ success: false, message: 'Server error generating discount QR code' });
  }
};

// Redeem trip discount QR code and apply discount to registration
const redeemTripDiscountQRCode = async (req, res) => {
  try {
    const { qrData, code } = req.body;

    if (!qrData) {
      return res.status(400).json({ success: false, message: 'QR data is required' });
    }

    let parsed;
    try {
      parsed = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
    } catch (parseErr) {
      return res.status(400).json({ success: false, message: 'Invalid QR data' });
    }

    if (!parsed || parsed.type !== 'trip_discount' || !parsed.tripId || !parsed.registrationId) {
      return res.status(400).json({ success: false, message: 'QR code is not valid for trip discounts' });
    }

    const { tripId, registrationId, userId, discountPercentage, verificationCode } = parsed;

    if (!mongoose.Types.ObjectId.isValid(tripId) || !mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({ success: false, message: 'Invalid QR payload identifiers' });
    }

    // Ensure the same user is redeeming
    if (!req.user || (userId && req.user._id.toString() !== userId.toString())) {
      return res.status(403).json({ success: false, message: 'You are not authorized to redeem this QR code' });
    }

    const registration = await EventRegistration.findById(registrationId);
    if (!registration || registration.eventType !== 'trip' || registration.eventId.toString() !== tripId) {
      return res.status(404).json({ success: false, message: 'Registration not found for this trip' });
    }

    if (registration.registeredBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized to redeem discount for this registration' });
    }

    if (registration.discountApplied) {
      return res.status(400).json({ success: false, message: 'Discount already applied to this registration' });
    }

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (!trip.discountActive || trip.discountSlots <= 0) {
      return res.status(400).json({ success: false, message: 'Discount is not available for this trip' });
    }

    // Validate the user-provided code matches QR payload
    const providedCode = (code || '').toString().trim();
    if (!providedCode || providedCode !== (verificationCode || '').toString().trim()) {
      return res.status(400).json({ success: false, message: 'Invalid or missing verification code from QR scan' });
    }

    // Reserve a discount slot atomically
    const updatedTrip = await Trip.findOneAndUpdate(
      { _id: tripId, discountClaimedCount: { $lt: trip.discountSlots } },
      { $inc: { discountClaimedCount: 1 } },
      { new: true }
    );

    if (!updatedTrip) {
      return res.status(400).json({ success: false, message: 'All discount slots have been claimed' });
    }

    const basePrice = registration.priceAtRegistration || trip.price || 0;
    // Use 50% early bird discount for first 4
    const appliedPercentage = typeof discountPercentage === 'number' ? discountPercentage : trip.earlyBirdDiscountPercentage;
    const discountAmount = Number(((basePrice * appliedPercentage) / 100).toFixed(2));
    const finalAmount = Math.max(0, Number((basePrice - discountAmount).toFixed(2)));

    registration.discountApplied = true;
    registration.discountPercentage = appliedPercentage;
    registration.discountAmount = discountAmount;
    registration.discountAppliedAt = new Date();
    registration.discountSource = 'qr';
    await registration.save();

    console.log(`✅ Discount applied via QR for registration ${registrationId} on trip ${trip.name}`);

    const slotsRemaining = Math.max(0, (updatedTrip.discountSlots || 0) - (updatedTrip.discountClaimedCount || 0));

    res.status(200).json({
      success: true,
      message: 'Discount applied successfully',
      pricing: {
        basePrice,
        discountAmount,
        finalAmount,
        discountPercentage: appliedPercentage,
        slotsRemaining
      }
    });
  } catch (err) {
    console.error('Error redeeming trip discount QR code:', err);
    res.status(500).json({ success: false, message: 'Server error redeeming discount' });
  }
};

// Generate QR code for Special Event ticket
const generateSpecialEventTicketQRCode = async (req, res) => {
  try {
    const { specialEventId, registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(specialEventId)) {
      return res.status(400).json({ success: false, message: 'Invalid Special Event ID format' });
    }

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({ success: false, message: 'Invalid registration ID format' });
    }

    const specialEvent = await SpecialEvent.findById(specialEventId);
    if (!specialEvent) {
      return res.status(404).json({ success: false, message: 'Special Event not found' });
    }

    const registration = await EventRegistration.findById(registrationId);
    if (!registration || registration.eventType !== 'specialEvent' || registration.eventId.toString() !== specialEventId) {
      return res.status(404).json({ success: false, message: 'Registration not found for this Special Event' });
    }

    // Ensure the logged-in user owns this registration
    if (!req.user || registration.registeredBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized to generate QR code for this registration' });
    }

    // Get user details
    const user = await User.findById(req.user._id);
    const userName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : registration.registrantName;

    // Create QR code data with event name, date, user name, and unique registration ID
    const qrData = {
      type: 'special_event_ticket',
      specialEventId: specialEventId.toString(),
      registrationId: registrationId.toString(),
      eventName: specialEvent.name,
      eventDate: specialEvent.date.toISOString(),
      eventTime: specialEvent.time,
      userName: userName,
      userEmail: registration.registrantEmail,
      uniqueRegistrationId: registration._id.toString(),
      generatedAt: new Date().toISOString()
    };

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

    console.log(`✅ Special Event ticket QR code generated for registration ${registrationId} on event ${specialEvent.name}`);

    res.status(200).json({
      success: true,
      message: 'QR code ticket generated successfully',
      qrCode: qrCodeDataURL,
      ticketInfo: {
        eventName: specialEvent.name,
        eventDate: specialEvent.date,
        eventTime: specialEvent.time,
        location: specialEvent.location,
        userName: userName,
        registrationId: registration._id.toString()
      }
    });
  } catch (err) {
    console.error('Error generating Special Event ticket QR code:', err);
    res.status(500).json({ success: false, message: 'Server error generating QR code' });
  }
};

// Redeem referral code (friend uses code only; applies to their own registration for the trip)
const redeemReferralCode = async (req, res) => {
  try {
    const { tripId, referralCode } = req.body;

    if (!tripId || !referralCode) {
      return res.status(400).json({ success: false, message: 'Trip ID and referral code are required' });
    }

    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID' });
    }

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (!trip.discountActive) {
      return res.status(400).json({ success: false, message: 'Discount program not active for this trip' });
    }

    // Find the registration with this referral code
    const referrerRegistration = await EventRegistration.findOne({
      eventType: 'trip',
      eventId: tripId,
      referralCode: referralCode
    });

    if (!referrerRegistration) {
      return res.status(404).json({ success: false, message: 'Invalid referral code' });
    }

    // Check if referrer is one of the first 4
    if (!referrerRegistration.discountApplied) {
      return res.status(400).json({ success: false, message: 'Referral code only valid for early bird discount holders' });
    }

    // Check if referrer already used their referral
    if (referrerRegistration.referralUsed) {
      return res.status(400).json({ success: false, message: 'This referral code has already been used' });
    }

    // Check total referral slots (max 4 referrals total)
    if (trip.referralSlotsUsed >= trip.discountSlots) {
      return res.status(400).json({ success: false, message: 'All referral slots have been used' });
    }

    // Find the friend's registration for this trip (current user)
    const friendRegistration = await EventRegistration.findOne({
      eventType: 'trip',
      eventId: tripId,
      registeredBy: req.user._id
    });

    if (!friendRegistration) {
      return res.status(404).json({ success: false, message: 'No registration found for you on this trip' });
    }

    if (friendRegistration.discountApplied) {
      return res.status(400).json({ success: false, message: 'Friend already has a discount applied' });
    }

    // Apply 20% referral discount to friend
    const discountPercentage = trip.referralDiscountPercentage; // 20%
    const basePrice = friendRegistration.priceAtRegistration || trip.price;
    const discountAmount = Math.round((basePrice * discountPercentage) / 100);
    const finalAmount = Math.max(0, basePrice - discountAmount);

    friendRegistration.discountApplied = true;
    friendRegistration.discountPercentage = discountPercentage;
    friendRegistration.discountAmount = discountAmount;
    friendRegistration.discountAppliedAt = new Date();
    friendRegistration.discountSource = 'referral';
    friendRegistration.referredBy = referrerRegistration.registeredBy;
    await friendRegistration.save();

    // Mark referrer's referral as used
    referrerRegistration.referralUsed = true;
    await referrerRegistration.save();

    // Increment trip's referral counter atomically
    await Trip.findByIdAndUpdate(
      tripId,
      { $inc: { referralSlotsUsed: 1 } },
      { new: true }
    );

    console.log(`✅ Referral discount applied: ${friendRegistration.registrantEmail} referred by registration ${referrerRegistration._id}`);

    res.status(200).json({
      success: true,
      message: 'Referral discount applied successfully',
      pricing: {
        basePrice,
        discountAmount,
        finalAmount,
        discountPercentage
      }
    });
  } catch (err) {
    console.error('Error redeeming referral code:', err);
    res.status(500).json({ success: false, message: 'Server error redeeming referral' });
  }
};

module.exports = {
  generateQRCode,
  generateTripDiscountQRCode,
  redeemTripDiscountQRCode,
  redeemReferralCode,
  generateSpecialEventTicketQRCode
};

