const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Payment = require('../models/Payment');
const EventRegistration = require('../models/EventRegistration');
const User = require('../models/User');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const { sendPaymentReceiptEmail } = require('../utils/emailService');
const crypto = require('crypto');

// Generate unique transaction ID
const generateTransactionId = () => {
  return 'TXN-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
};

// Get event price
const getEventPrice = async (eventType, eventId) => {
  let event;
  if (eventType === 'trip') {
    event = await Trip.findById(eventId);
  } else if (eventType === 'workshop') {
    event = await Workshop.findById(eventId);
  } else {
    throw new Error('Invalid event type');
  }

  if (!event) {
    throw new Error('Event not found');
  }

  const price = eventType === 'trip' ? event.price : (event.price || 0);
  return price;
};

// Create Stripe payment intent
const createStripePaymentIntent = async (req, res) => {
  try {
    const { registrationId } = req.body;
    const userId = req.user._id;

    // Find registration
    const registration = await EventRegistration.findById(registrationId)
      .populate('registeredBy');

    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify user owns this registration
    if (registration.registeredBy._id.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'You can only pay for your own registrations' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'paid') {
      return res.status(400).json({ message: 'This registration is already paid' });
    }

    // Get event price
    const amount = await getEventPrice(registration.eventType, registration.eventId);

    if (amount <= 0) {
      return res.status(400).json({ message: 'This event is free. No payment required.' });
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
          userId: userId.toString(),
          registrationId: registrationId.toString(),
          eventType: registration.eventType,
          eventId: registration.eventId.toString()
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
      userId: userId,
      registrationId: registrationId,
      eventType: registration.eventType,
      eventId: registration.eventId,
      eventTypeModel: registration.eventTypeModel,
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
    res.status(500).json({ message: 'Server error creating payment intent' });
  }
};

// Confirm Stripe payment
const confirmStripePayment = async (req, res) => {
  try {
    const { paymentId, paymentIntentId } = req.body;
    const userId = req.user._id;

    // Find payment
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    // Verify user owns this payment
    if (payment.userId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status === 'succeeded') {
      // Update payment record
      payment.status = 'completed';
      payment.stripeChargeId = paymentIntent.latest_charge;
      payment.paidAt = new Date();
      await payment.save();

      // Update registration
      const registration = await EventRegistration.findById(payment.registrationId);
      if (registration) {
        registration.paymentStatus = 'paid';
        registration.paymentId = payment._id;
        await registration.save();
      }

      // Get event details for email
      let event;
      if (payment.eventType === 'trip') {
        event = await Trip.findById(payment.eventId);
      } else if (payment.eventType === 'workshop') {
        event = await Workshop.findById(payment.eventId);
      }

      // Send receipt email
      const user = await User.findById(userId);
      if (user && event) {
        const eventName = event.name || event.type || 'Event';
        await sendPaymentReceiptEmail(
          user.email,
          `${user.firstName} ${user.lastName}`,
          payment.amount,
          payment.transactionId,
          eventName,
          payment.paidAt,
          payment.paymentMethod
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
    res.status(500).json({ message: 'Server error confirming payment' });
  }
};

// Pay with wallet
const payWithWallet = async (req, res) => {
  try {
    const { registrationId } = req.body;
    const userId = req.user._id;

    // Find registration
    const registration = await EventRegistration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify user owns this registration
    if (registration.registeredBy.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'You can only pay for your own registrations' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'paid') {
      return res.status(400).json({ message: 'This registration is already paid' });
    }

    // Get user with wallet
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get event price
    const amount = await getEventPrice(registration.eventType, registration.eventId);

    if (amount <= 0) {
      return res.status(400).json({ message: 'This event is free. No payment required.' });
    }

    // Check wallet balance
    if (user.wallet.balance < amount) {
      return res.status(400).json({ 
        message: `Insufficient wallet balance. You have $${user.wallet.balance.toFixed(2)}, but need $${amount.toFixed(2)}.` 
      });
    }

    // Create payment record
    const transactionId = generateTransactionId();
    const payment = new Payment({
      userId: userId,
      registrationId: registrationId,
      eventType: registration.eventType,
      eventId: registration.eventId,
      eventTypeModel: registration.eventTypeModel,
      amount: amount,
      currency: 'USD',
      paymentMethod: 'wallet',
      status: 'completed',
      transactionId: transactionId,
      walletTransactionId: transactionId,
      paidAt: new Date()
    });

    await payment.save();

    // Deduct from wallet
    user.wallet.balance -= amount;
    user.wallet.lastUpdated = new Date();
    await user.save();

    // Update registration
    registration.paymentStatus = 'paid';
    registration.paymentId = payment._id;
    await registration.save();

    // Get event details for email
    let event;
    if (registration.eventType === 'trip') {
      event = await Trip.findById(registration.eventId);
    } else if (registration.eventType === 'workshop') {
      event = await Workshop.findById(registration.eventId);
    }

    // Send receipt email
    if (event) {
      const eventName = event.name || event.type || 'Event';
      await sendPaymentReceiptEmail(
        user.email,
        `${user.firstName} ${user.lastName}`,
        amount,
        transactionId,
        eventName,
        payment.paidAt,
        'wallet'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Payment completed successfully using wallet',
      payment: {
        id: payment._id,
        transactionId: payment.transactionId,
        amount: payment.amount,
        status: payment.status,
        paidAt: payment.paidAt
      },
      walletBalance: user.wallet.balance
    });

  } catch (err) {
    console.error('Error processing wallet payment:', err);
    res.status(500).json({ message: 'Server error processing wallet payment' });
  }
};

// Get payment status
const getPaymentStatus = async (req, res) => {
  try {
    const { registrationId } = req.params;
    const userId = req.user._id;

    const registration = await EventRegistration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify user owns this registration
    if (registration.registeredBy.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    let payment = null;
    if (registration.paymentId) {
      payment = await Payment.findById(registration.paymentId);
    }

    // Get event price
    const amount = await getEventPrice(registration.eventType, registration.eventId);

    // Get user wallet balance
    const user = await User.findById(userId);
    const walletBalance = user ? user.wallet.balance : 0;

    res.status(200).json({
      success: true,
      paymentStatus: registration.paymentStatus,
      amount: amount,
      walletBalance: walletBalance,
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
    res.status(500).json({ message: 'Server error getting payment status' });
  }
};

module.exports = {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus
};

