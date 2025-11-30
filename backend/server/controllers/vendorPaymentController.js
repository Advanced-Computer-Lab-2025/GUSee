const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Payment = require('../models/Payment');
const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const Vendor = require('../models/Vendor');
const Bazaar = require('../models/Bazaar');
const { sendPaymentReceiptEmail } = require('../utils/emailService');
const crypto = require('crypto');

// Generate unique transaction ID
const generateTransactionId = () => {
  return 'TXN-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
};

// Create Stripe payment intent for vendor application
const createStripePaymentIntent = async (req, res) => {
  try {
    const { applicationId } = req.body;
    const vendorId = req.user._id;

    // Find application
    const application = await VendorBazaarApplication.findById(applicationId)
      .populate('vendorId')
      .populate('bazaarId');

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    // Verify vendor owns this application
    if (application.vendorId._id.toString() !== vendorId.toString()) {
      return res.status(403).json({ success: false, message: 'You can only pay for your own applications' });
    }

    // Check if application is approved
    if (application.status !== 'approved') {
      return res.status(400).json({ 
        success: false,
        message: 'Application must be approved before payment' 
      });
    }

    // Check if already paid
    if (application.paymentStatus === 'paid') {
      return res.status(400).json({ 
        success: false,
        message: 'This application has already been paid' 
      });
    }

    const amount = application.participationFee || 0;
    if (amount <= 0) {
      return res.status(400).json({ 
        success: false,
        message: 'No payment required for this application' 
      });
    }

    // Check if Stripe is configured
    if (!process.env.STRIPE_SECRET_KEY) {
      console.error('❌ STRIPE_SECRET_KEY is not set in environment variables');
      return res.status(500).json({ 
        success: false,
        message: 'Payment processing is not configured. Please contact support.' 
      });
    }

    // Create payment intent
    let paymentIntent;
    try {
      paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency: 'usd',
        metadata: {
          vendorId: vendorId.toString(),
          applicationId: applicationId.toString(),
          eventType: 'bazaar',
          bazaarId: application.bazaarId._id.toString()
        }
      });

      console.log('✅ Stripe payment intent created:', paymentIntent.id);
      console.log('✅ Client secret:', paymentIntent.client_secret ? 'Present' : 'MISSING');
    } catch (stripeError) {
      console.error('❌ Stripe API error:', stripeError);
      return res.status(500).json({ 
        success: false,
        message: stripeError.message || 'Failed to create payment intent with Stripe' 
      });
    }

    if (!paymentIntent.client_secret) {
      console.error('❌ Payment intent created but client_secret is missing');
      return res.status(500).json({ 
        success: false,
        message: 'Payment intent created but client secret is missing' 
      });
    }

    // Create payment record
    const transactionId = generateTransactionId();
    const payment = new Payment({
      userId: vendorId,
      userTypeModel: 'Vendor',
      applicationId: applicationId,
      eventType: 'bazaar',
      eventId: application.bazaarId._id,
      eventTypeModel: 'VendorBazaarApplication',
      amount: amount,
      currency: 'USD',
      paymentMethod: 'stripe',
      status: 'pending',
      stripePaymentIntentId: paymentIntent.id,
      transactionId: transactionId
    });

    await payment.save();

    console.log('✅ Payment record created:', payment._id);

    res.status(200).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentId: payment._id.toString(),
      amount: amount
    });

  } catch (err) {
    console.error('Error creating Stripe payment intent:', err);
    res.status(500).json({ success: false, message: 'Server error creating payment intent' });
  }
};

// Confirm Stripe payment for vendor application
const confirmStripePayment = async (req, res) => {
  try {
    const { paymentId, paymentIntentId } = req.body;
    const vendorId = req.user._id;

    // Find payment
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    // Verify vendor owns this payment
    if (payment.userId.toString() !== vendorId.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status === 'succeeded') {
      // Update payment record
      payment.status = 'completed';
      payment.stripeChargeId = paymentIntent.latest_charge;
      payment.paidAt = new Date();
      await payment.save();

      // Update application
      const application = await VendorBazaarApplication.findById(payment.applicationId);
      if (application) {
        application.paymentStatus = 'paid';
        application.paymentId = payment._id;
        await application.save();
      }

      // Get event details for email
      const applicationWithBazaar = await VendorBazaarApplication.findById(payment.applicationId)
        .populate('bazaarId')
        .populate('vendorId');

      // Send receipt email
      if (applicationWithBazaar && applicationWithBazaar.vendorId && applicationWithBazaar.bazaarId) {
        await sendPaymentReceiptEmail(
          applicationWithBazaar.vendorId.email,
          applicationWithBazaar.vendorId.companyName,
          payment.amount,
          payment.transactionId,
          applicationWithBazaar.bazaarId.name,
          payment.paidAt
        );
      }

      res.status(200).json({
        success: true,
        message: 'Payment completed successfully',
        payment: {
          id: payment._id,
          transactionId: payment.transactionId,
          amount: payment.amount,
          status: payment.status,
          paidAt: payment.paidAt
        }
      });
    } else {
      // Payment failed
      payment.status = 'failed';
      await payment.save();

      res.status(400).json({
        success: false,
        message: `Payment ${paymentIntent.status}. Please try again.`
      });
    }

  } catch (err) {
    console.error('Error confirming Stripe payment:', err);
    res.status(500).json({ success: false, message: 'Server error confirming payment' });
  }
};

// Pay with wallet for vendor application
const payWithWallet = async (req, res) => {
  try {
    const { applicationId } = req.body;
    const vendorId = req.user._id;

    // Find application
    const application = await VendorBazaarApplication.findById(applicationId)
      .populate('vendorId')
      .populate('bazaarId');

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    // Verify vendor owns this application
    if (application.vendorId._id.toString() !== vendorId.toString()) {
      return res.status(403).json({ success: false, message: 'You can only pay for your own applications' });
    }

    // Check if application is approved
    if (application.status !== 'approved') {
      return res.status(400).json({ 
        success: false,
        message: 'Application must be approved before payment' 
      });
    }

    // Check if already paid
    if (application.paymentStatus === 'paid') {
      return res.status(400).json({ 
        success: false,
        message: 'This application has already been paid' 
      });
    }

    const amount = application.participationFee || 0;
    if (amount <= 0) {
      return res.status(400).json({ 
        success: false,
        message: 'No payment required for this application' 
      });
    }

    // Get vendor (vendors don't have wallets, so this would need to be implemented)
    // For now, we'll return an error
    return res.status(400).json({ 
      success: false,
      message: 'Wallet payment is not available for vendors at this time. Please use card payment.' 
    });

  } catch (err) {
    console.error('Error processing wallet payment:', err);
    res.status(500).json({ success: false, message: 'Server error processing wallet payment' });
  }
};

// Get payment status for vendor application
const getPaymentStatus = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const vendorId = req.user._id;

    const application = await VendorBazaarApplication.findById(applicationId);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    // Verify vendor owns this application
    if (application.vendorId.toString() !== vendorId.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    let payment = null;
    if (application.paymentId) {
      payment = await Payment.findById(application.paymentId);
    }

    // Check if payment deadline has passed
    const now = new Date();
    let paymentStatus = application.paymentStatus;
    if (application.paymentDeadline && now > application.paymentDeadline && paymentStatus === 'pending') {
      paymentStatus = 'overdue';
      // Update application if not already updated
      if (application.paymentStatus !== 'overdue') {
        application.paymentStatus = 'overdue';
        await application.save();
      }
    }

    res.status(200).json({
      success: true,
      paymentStatus: paymentStatus,
      participationFee: application.participationFee || 0,
      paymentDeadline: application.paymentDeadline,
      payment: payment ? {
        id: payment._id,
        transactionId: payment.transactionId,
        amount: payment.amount,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        paidAt: payment.paidAt
      } : null
    });

  } catch (err) {
    console.error('Error getting payment status:', err);
    res.status(500).json({ success: false, message: 'Server error getting payment status' });
  }
};

module.exports = {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus
};

