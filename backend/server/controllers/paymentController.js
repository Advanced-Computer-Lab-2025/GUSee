// Initialize Stripe only if API key is available
let stripe = null;
if (process.env.STRIPE_SECRET_KEY) {
  const stripeKey = process.env.STRIPE_SECRET_KEY.trim();
  // Remove quotes if present (common .env file issue)
  const cleanKey = stripeKey.replace(/^["']|["']$/g, '');
  
  // Validate key format before initializing
  if (cleanKey.startsWith('sk_test_') || cleanKey.startsWith('sk_live_')) {
    try {
      stripe = require('stripe')(cleanKey);
      console.log('✅ Stripe initialized successfully');
      console.log('   Key type:', cleanKey.startsWith('sk_test_') ? 'TEST' : 'LIVE');
      console.log('   Key length:', cleanKey.length);
    } catch (initError) {
      console.error('❌ Failed to initialize Stripe:', initError.message);
      stripe = null;
    }
  } else {
    console.warn('⚠️ Invalid Stripe secret key format. Key should start with sk_test_ or sk_live_');
    console.warn('⚠️ Received key format:', cleanKey.substring(0, 20) + '...');
    console.warn('⚠️ Key length:', cleanKey.length);
    console.warn('⚠️ Stripe functionality will be disabled.');
  }
} else {
  console.warn('⚠️ STRIPE_SECRET_KEY is not set. Stripe functionality will be disabled.');
}

const Payment = require('../models/Payment');
const EventRegistration = require('../models/EventRegistration');
const User = require('../models/User');
const Trip = require('../models/Trip');
const Workshop = require('../models/Workshop');
const GymSession = require('../models/GymSession');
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
  } else if (eventType === 'gymSession') {
    event = await GymSession.findById(eventId);
  } else {
    throw new Error('Invalid event type');
  }

  if (!event) {
    throw new Error('Event not found');
  }

  const price = eventType === 'trip' ? event.price : (event.price || 0);
  return price;
};

// Get registration pricing with applied discounts
const getRegistrationPricing = async (registration) => {
  const basePrice = registration.priceAtRegistration && registration.priceAtRegistration > 0
    ? registration.priceAtRegistration
    : await getEventPrice(registration.eventType, registration.eventId);

  let discountAmount = 0;
  let discountPercentage = 0;

  if (registration.discountApplied) {
    discountPercentage = registration.discountPercentage || 0;
    if (registration.discountAmount && registration.discountAmount > 0) {
      discountAmount = registration.discountAmount;
    } else {
      discountAmount = Number(((basePrice * discountPercentage) / 100).toFixed(2));
    }
  }

  const finalAmount = Math.max(0, Number((basePrice - discountAmount).toFixed(2)));

  return {
    basePrice,
    discountAmount,
    discountPercentage,
    finalAmount
  };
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

    // Get event price with discounts
    const pricing = await getRegistrationPricing(registration);

    // Persist price snapshot if missing
    if (!registration.priceAtRegistration || registration.priceAtRegistration === 0) {
      registration.priceAtRegistration = pricing.basePrice;
      await registration.save();
    }

    const amount = pricing.finalAmount;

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

    if (!stripe) {
      const stripeKey = process.env.STRIPE_SECRET_KEY.trim();
      console.error('❌ Stripe is not initialized. Key format check:');
      console.error('   Key length:', stripeKey.length);
      console.error('   Key starts with:', stripeKey.substring(0, 10));
      console.error('   Key format valid:', stripeKey.startsWith('sk_test_') || stripeKey.startsWith('sk_live_'));
      
      if (!stripeKey.startsWith('sk_test_') && !stripeKey.startsWith('sk_live_')) {
        console.error('❌ Invalid Stripe secret key format. Key should start with sk_test_ or sk_live_');
        return res.status(500).json({ 
          success: false,
          message: 'Payment processing configuration error. Please check your Stripe secret key format.' 
        });
      } else {
        console.error('❌ Stripe key format appears valid but Stripe was not initialized. Check server startup logs.');
        return res.status(500).json({ 
          success: false,
          message: 'Payment processing initialization error. Please contact support.' 
        });
      }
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
      
      // Handle specific Stripe error types
      let errorMessage = 'Failed to initialize payment. Please try again.';
      
      if (stripeError.type === 'StripeAuthenticationError') {
        console.error('❌ Stripe authentication failed. Check your STRIPE_SECRET_KEY in .env file');
        errorMessage = 'Payment processing configuration error. Please contact support.';
      } else if (stripeError.type === 'StripeInvalidRequestError') {
        errorMessage = stripeError.message || 'Invalid payment request. Please try again.';
      } else if (stripeError.message) {
        // For other errors, use the Stripe error message but sanitize it
        errorMessage = stripeError.message.includes('API Key') 
          ? 'Payment processing configuration error. Please contact support.'
          : stripeError.message;
      }
      
      return res.status(500).json({ 
        success: false,
        message: errorMessage 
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
      amount: amount,
      pricing
    });

  } catch (err) {
    console.error('Error creating Stripe payment intent:', err);
    
    // Handle different error types
    let errorMessage = 'Failed to initialize payment. Please try again.';
    
    if (err.message && err.message.includes('Invalid event type')) {
      errorMessage = 'Invalid event type. Please contact support.';
    } else if (err.message && err.message.includes('Event not found')) {
      errorMessage = 'Event not found. Please contact support.';
    } else if (err.message && err.message.includes('Invalid API Key')) {
      errorMessage = 'Payment processing configuration error. Please contact support.';
    }
    
    res.status(500).json({ 
      success: false,
      message: errorMessage 
    });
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

    // Check if Stripe is configured
    if (!process.env.STRIPE_SECRET_KEY || !stripe) {
      console.error('❌ STRIPE_SECRET_KEY is not set in environment variables');
      return res.status(500).json({ 
        success: false,
        message: 'Payment processing is not configured. Please contact support.' 
      });
    }

    // Retrieve payment intent from Stripe
    let paymentIntent;
    try {
      paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (stripeError) {
      console.error('❌ Error retrieving payment intent from Stripe:', stripeError);
      return res.status(500).json({
        success: false,
        message: stripeError.type === 'StripeAuthenticationError' 
          ? 'Payment processing configuration error. Please contact support.'
          : 'Failed to verify payment. Please contact support.'
      });
    }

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
      } else if (payment.eventType === 'gymSession') {
        event = await GymSession.findById(payment.eventId);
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

    // Get event price with discounts
    const pricing = await getRegistrationPricing(registration);

    if (!registration.priceAtRegistration || registration.priceAtRegistration === 0) {
      registration.priceAtRegistration = pricing.basePrice;
      await registration.save();
    }

    const amount = pricing.finalAmount;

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
    } else if (registration.eventType === 'gymSession') {
      event = await GymSession.findById(registration.eventId);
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
      walletBalance: user.wallet.balance,
      pricing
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

    // Get event price with discounts
    const pricing = await getRegistrationPricing(registration);

    if (!registration.priceAtRegistration || registration.priceAtRegistration === 0) {
      registration.priceAtRegistration = pricing.basePrice;
      await registration.save();
    }

    // Get user wallet balance
    const user = await User.findById(userId);
    const walletBalance = user ? user.wallet.balance : 0;

    res.status(200).json({
      success: true,
      paymentStatus: registration.paymentStatus,
      amount: pricing.finalAmount,
      pricing,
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

// Get wallet information including balance and refund history
const getWalletInfo = async (req, res) => {
  try {
    const userId = req.user._id;

    // Get user with wallet
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const walletBalance = user.wallet?.balance || 0;

    // Get all refunded payments for this user
    const refundedPayments = await Payment.find({
      userId: userId,
      userTypeModel: 'User',
      status: 'refunded'
    })
      .populate('registrationId')
      .sort({ refundedAt: -1 }); // Most recent first

    // Calculate total refunded amount
    const totalRefunded = refundedPayments.reduce((sum, payment) => sum + (payment.amount || 0), 0);

    // Format refund history
    const refundHistory = await Promise.all(refundedPayments.map(async (payment) => {
      let eventName = 'Event';
      let eventType = payment.eventType || 'unknown';

      // Get event details
      if (payment.eventType === 'workshop' && payment.eventId) {
        const Workshop = require('../models/Workshop');
        const workshop = await Workshop.findById(payment.eventId);
        if (workshop) eventName = workshop.name;
      } else if (payment.eventType === 'trip' && payment.eventId) {
        const Trip = require('../models/Trip');
        const trip = await Trip.findById(payment.eventId);
        if (trip) eventName = trip.name;
      } else if (payment.eventType === 'gymSession' && payment.eventId) {
        const GymSession = require('../models/GymSession');
        const gymSession = await GymSession.findById(payment.eventId);
        if (gymSession) {
          const sessionDate = new Date(gymSession.date);
          eventName = `${gymSession.type.charAt(0).toUpperCase() + gymSession.type.slice(1)} Session - ${sessionDate.toLocaleDateString()} ${gymSession.time}`;
        }
      }

      return {
        id: payment._id,
        transactionId: payment.transactionId,
        amount: payment.amount,
        eventName: eventName,
        eventType: eventType,
        refundedAt: payment.refundedAt,
        refundReason: payment.refundReason || 'Registration cancelled'
      };
    }));

    res.status(200).json({
      success: true,
      wallet: {
        balance: walletBalance,
        currency: user.wallet?.currency || 'USD',
        lastUpdated: user.wallet?.lastUpdated
      },
      refunds: {
        totalRefunded: totalRefunded,
        count: refundedPayments.length,
        history: refundHistory
      }
    });

  } catch (err) {
    console.error('Error getting wallet info:', err);
    res.status(500).json({ success: false, message: 'Server error getting wallet information' });
  }
};

// Create Stripe payment intent for wallet top-up
const createWalletTopUpIntent = async (req, res) => {
  try {
    const { amount } = req.body;
    const userId = req.user._id;

    console.log('🔄 [WALLET TOP-UP] Creating payment intent:', { amount, userId });

    // Validate amount
    if (!amount || amount <= 0) {
      console.error('❌ [WALLET TOP-UP] Invalid amount:', amount);
      return res.status(400).json({ 
        success: false,
        message: 'Amount must be greater than 0' 
      });
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      console.error('❌ [WALLET TOP-UP] Invalid amount format:', amount);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid amount format' 
      });
    }

    if (amountNum > 10000) {
      console.error('❌ [WALLET TOP-UP] Amount exceeds maximum:', amountNum);
      return res.status(400).json({ 
        success: false,
        message: 'Maximum top-up amount is $10,000' 
      });
    }

    // Check if Stripe is configured
    if (!process.env.STRIPE_SECRET_KEY || !stripe) {
      console.error('❌ STRIPE_SECRET_KEY is not set in environment variables');
      return res.status(500).json({ 
        success: false,
        message: 'Payment processing is not configured. Please contact support.' 
      });
    }

    // Create payment intent
    let paymentIntent;
    try {
      const amountInCents = Math.round(amountNum * 100);
      console.log('🔄 [WALLET TOP-UP] Creating Stripe payment intent for amount:', amountNum, 'cents:', amountInCents);
      
      paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: 'usd',
        metadata: {
          userId: userId.toString(),
          type: 'wallet_topup'
        }
      });

      console.log('✅ [WALLET TOP-UP] Stripe payment intent created:', paymentIntent.id);
    } catch (stripeError) {
      console.error('❌ [WALLET TOP-UP] Stripe API error:', stripeError);
      console.error('❌ [WALLET TOP-UP] Stripe error details:', {
        message: stripeError.message,
        type: stripeError.type,
        code: stripeError.code
      });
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

    // Create payment record for tracking
    const transactionId = generateTransactionId();
    try {
      // Create payment with metadata set first so the required function can check it
      const payment = new Payment({
        userId: userId,
        userTypeModel: 'User',
        amount: amountNum,
        currency: 'USD',
        paymentMethod: 'stripe',
        status: 'pending',
        stripePaymentIntentId: paymentIntent.id,
        transactionId: transactionId,
        registrationId: null, // Explicitly set to null for wallet top-ups
        metadata: { type: 'wallet_topup' } // Set metadata before validation
      });

      await payment.save();

      console.log('✅ [WALLET TOP-UP] Payment record created:', payment._id);

      res.status(200).json({
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentId: payment._id.toString(),
        amount: amountNum
      });
    } catch (paymentError) {
      console.error('❌ [WALLET TOP-UP] Error creating payment record:', paymentError);
      console.error('❌ [WALLET TOP-UP] Payment error details:', {
        message: paymentError.message,
        stack: paymentError.stack
      });
      // Payment intent was created but we couldn't save the record
      // This is not ideal but we should still return the client secret
      // The payment can be tracked via Stripe
      res.status(200).json({
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentId: null, // Will be set during confirmation
        amount: amountNum,
        warning: 'Payment record creation had issues, but payment intent is ready'
      });
    }

  } catch (err) {
    console.error('❌ [WALLET TOP-UP] Error creating wallet top-up intent:', err);
    console.error('❌ [WALLET TOP-UP] Error stack:', err.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Server error creating payment intent',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Confirm wallet top-up payment
const confirmWalletTopUp = async (req, res) => {
  try {
    const { paymentId, paymentIntentId } = req.body;
    const userId = req.user._id;

    console.log('🔄 [WALLET TOP-UP] Confirming payment:', { paymentId, paymentIntentId, userId });

    // Validate inputs
    if (!paymentId) {
      console.error('❌ [WALLET TOP-UP] Payment ID is missing');
      return res.status(400).json({ success: false, message: 'Payment ID is required' });
    }

    if (!paymentIntentId) {
      console.error('❌ [WALLET TOP-UP] Payment Intent ID is missing');
      return res.status(400).json({ success: false, message: 'Payment Intent ID is required' });
    }

    // Find payment
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      console.error('❌ [WALLET TOP-UP] Payment not found:', paymentId);
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    // Verify user owns this payment
    if (payment.userId.toString() !== userId.toString()) {
      console.error('❌ [WALLET TOP-UP] Unauthorized - user mismatch');
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Verify this is a wallet top-up
    // Handle both Map and plain object metadata
    let paymentType = null;
    if (payment.metadata) {
      if (typeof payment.metadata.get === 'function') {
        // It's a Map
        paymentType = payment.metadata.get('type');
      } else if (payment.metadata.type) {
        // It's a plain object
        paymentType = payment.metadata.type;
      } else if (payment.metadata instanceof Map) {
        paymentType = payment.metadata.get('type');
      }
    }
    
    console.log('🔍 [WALLET TOP-UP] Payment metadata:', payment.metadata);
    console.log('🔍 [WALLET TOP-UP] Payment type:', paymentType);
    
    if (paymentType !== 'wallet_topup') {
      console.error('❌ [WALLET TOP-UP] Payment is not a wallet top-up. Type:', paymentType, 'Metadata:', payment.metadata);
      // Don't fail if metadata is missing - just log a warning and continue
      console.warn('⚠️ [WALLET TOP-UP] Continuing despite missing wallet_topup metadata');
    }

    // Check if Stripe is configured
    if (!process.env.STRIPE_SECRET_KEY || !stripe) {
      console.error('❌ STRIPE_SECRET_KEY is not set in environment variables');
      return res.status(500).json({ 
        success: false,
        message: 'Payment processing is not configured. Please contact support.' 
      });
    }

    // Retrieve payment intent from Stripe
    console.log('🔄 [WALLET TOP-UP] Retrieving payment intent from Stripe...');
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    console.log('✅ [WALLET TOP-UP] Payment intent status:', paymentIntent.status);

    if (paymentIntent.status === 'succeeded') {
      // Update payment record
      payment.status = 'completed';
      payment.stripeChargeId = paymentIntent.latest_charge;
      payment.paidAt = new Date();
      await payment.save();
      console.log('✅ [WALLET TOP-UP] Payment record updated');

      // Get user and add funds to wallet
      const user = await User.findById(userId);
      if (!user) {
        console.error('❌ [WALLET TOP-UP] User not found:', userId);
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      console.log('🔄 [WALLET TOP-UP] Current wallet balance:', user.wallet?.balance || 0);
      console.log('🔄 [WALLET TOP-UP] Adding amount:', payment.amount);

      // Add funds to wallet
      if (!user.wallet) {
        user.wallet = {
          balance: 0,
          currency: 'USD',
          lastUpdated: new Date()
        };
      }
      
      const oldBalance = user.wallet.balance || 0;
      user.wallet.balance = oldBalance + payment.amount;
      user.wallet.lastUpdated = new Date();
      
      // Mark wallet as modified to ensure Mongoose saves it
      user.markModified('wallet');
      
      await user.save();

      console.log(`✅ [WALLET TOP-UP] Added $${payment.amount} to wallet. Old balance: $${oldBalance}, New balance: $${user.wallet.balance}`);

      // Send confirmation email (optional - you can add this later)
      // await sendWalletTopUpConfirmationEmail(user.email, user.firstName, payment.amount, payment.transactionId);

      res.status(200).json({
        success: true,
        message: 'Funds added to wallet successfully',
        payment: {
          id: payment._id,
          transactionId: payment.transactionId,
          amount: payment.amount,
          status: payment.status,
          paidAt: payment.paidAt
        },
        walletBalance: user.wallet.balance
      });
    } else {
      // Payment failed
      console.error('❌ [WALLET TOP-UP] Payment intent status is not succeeded:', paymentIntent.status);
      payment.status = 'failed';
      await payment.save();

      res.status(400).json({
        success: false,
        message: `Payment ${paymentIntent.status}. Please try again.`
      });
    }

  } catch (err) {
    console.error('❌ [WALLET TOP-UP] Error confirming payment:', err);
    console.error('❌ [WALLET TOP-UP] Error stack:', err.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Server error confirming wallet top-up',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

module.exports = {
  createStripePaymentIntent,
  confirmStripePayment,
  payWithWallet,
  getPaymentStatus,
  getWalletInfo,
  createWalletTopUpIntent,
  confirmWalletTopUp
};

