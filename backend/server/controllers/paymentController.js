const Payment = require('../models/Payment');
const Registration = require('../models/Registration');
const User = require('../models/User');
const Workshop = require('../models/Workshop');
const Trip = require('../models/Trip');
const BazaarApplication = require('../models/BazaarApplication');
const BoothApplication = require('../models/BoothApplication');
const { v4: uuidv4 } = require('uuid');
const { sendPaymentReceiptEmail } = require('../utils/emailService');

// Initialize Stripe
let stripe;
if (process.env.STRIPE_SECRET_KEY) {
  try {
    stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    console.log('✅ Stripe initialized successfully');
  } catch (error) {
    console.error('❌ Stripe initialization failed:', error.message);
    stripe = null;
  }
} else {
  console.warn('⚠️ STRIPE_SECRET_KEY not found. Payment features will be limited.');
  stripe = null;
}

const EVENT_MODELS = {
  workshop: Workshop,
  trip: Trip
};

// Get event price
async function getEventPrice(eventType, eventId) {
  const Model = EVENT_MODELS[eventType];
  if (!Model) return 0;
  
  const event = await Model.findById(eventId);
  return event?.price || 0;
}

// Mock payment validation for manual card input
async function validateMockPayment(cardNumber, cardAmount) {
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  const cleanCardNumber = cardNumber.replace(/\s/g, '');
  
  // Test card validation patterns
  const testCards = {
    '4242424242424242': { valid: true, type: 'visa' },
    '4000056655665556': { valid: true, type: 'visa_debit' },
    '5555555555554444': { valid: true, type: 'mastercard' },
    '378282246310005': { valid: true, type: 'amex' },
    '4000000000009995': { valid: false, error: 'Insufficient funds' },
    '4000000000000002': { valid: false, error: 'Card declined' },
    '4000000000000069': { valid: false, error: 'Expired card' },
    '4000000000000127': { valid: false, error: 'Incorrect CVC' }
  };

  const cardInfo = testCards[cleanCardNumber];
  
  if (!cardInfo) {
    // Default to valid for any other test card
    return { valid: true, type: 'test_card' };
  }
  
  if (!cardInfo.valid) {
    throw new Error(cardInfo.error);
  }
  
  return { valid: true, type: cardInfo.type };
}

// Create payment intent for Stripe
exports.createPaymentIntent = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId, amount } = req.body;

    if (!registrationId || !amount) {
      return res.status(400).json({ message: 'Registration ID and amount are required' });
    }

    // Verify registration exists and belongs to user - FIXED
    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify the registration belongs to the user
    if (!registration.userId.equals(userId)) {
      return res.status(403).json({ message: 'Not authorized to pay for this registration' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Registration already paid' });
    }

    // If Stripe is not configured, return mock payment intent
    if (!stripe) {
      console.warn('Stripe not configured, returning mock payment intent');
      return res.json({
        clientSecret: 'mock_client_secret_' + Date.now(),
        paymentIntentId: 'mock_payment_intent_' + Date.now(),
        mock: true
      });
    }

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        registrationId: registrationId.toString(),
        userId: userId.toString(),
        eventType: registration.kind,
        eventId: registration.eventId.toString()
      }
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });
  } catch (error) {
    console.error('Create payment intent error:', error);
    
    // If Stripe fails, fall back to mock mode
    if (error.type === 'StripeAuthenticationError' || error.code === 'invalid_api_key') {
      console.warn('Stripe authentication failed, falling back to mock mode');
      return res.json({
        clientSecret: 'mock_client_secret_' + Date.now(),
        paymentIntentId: 'mock_payment_intent_' + Date.now(),
        mock: true
      });
    }
    
    res.status(500).json({ message: error.message || 'Failed to create payment intent' });
  }
};

// Process payment (wallet or card)
exports.processPayment = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId, paymentMethod, useWallet, stripePaymentIntentId, cardDetails } = req.body;

    if (!registrationId) {
      return res.status(400).json({ message: 'Registration ID is required' });
    }

    // Get registration - FIXED: Use findById instead of findOne
    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify the registration belongs to the user
    if (!registration.userId.equals(userId)) {
      return res.status(403).json({ message: 'Not authorized to pay for this registration' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Registration already paid' });
    }

    // Get event details and price
    const Model = EVENT_MODELS[registration.kind];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }
    
    const event = await Model.findById(registration.eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    
    const eventPrice = event.price || 0;
    const eventName = registration.eventName || event.name || 'Event';
    
    if (eventPrice === 0) {
      // Free event, mark as completed
      registration.paymentStatus = 'completed';
      registration.amount = 0;
      registration.paidAt = new Date();
      await registration.save();
      
      return res.json({ 
        message: 'Registration completed (free event)',
        registration 
      });
    }

    // Get user with wallet
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let walletAmount = 0;
    let cardAmount = 0;
    let finalPaymentMethod = paymentMethod;

    // Calculate payment split
    if (useWallet && user.wallet && user.wallet.balance > 0) {
      walletAmount = Math.min(user.wallet.balance, eventPrice);
      cardAmount = eventPrice - walletAmount;
      
      if (cardAmount > 0) {
        finalPaymentMethod = 'mixed';
      } else {
        finalPaymentMethod = 'wallet';
      }
    } else {
      cardAmount = eventPrice;
      finalPaymentMethod = 'card';
    }

    // Verify payment if card is used
    if (cardAmount > 0) {
      if (!stripePaymentIntentId) {
        return res.status(400).json({ message: 'Payment intent ID required for card payment' });
      }

      // Handle mock payment intents (for manual card input)
      if (stripePaymentIntentId.startsWith('mock_')) {
        console.log('Mock payment intent detected - validating mock payment');
        
        // Validate mock payment with card details if provided
        if (cardDetails && cardDetails.cardNumber) {
          try {
            await validateMockPayment(cardDetails.cardNumber, cardAmount);
            console.log('Mock payment validation successful');
          } catch (mockError) {
            return res.status(400).json({ message: mockError.message });
          }
        }
        // If no card details provided, we still allow the mock payment to proceed
      } else {
        // Real Stripe payment intent verification
        if (!stripe) {
          return res.status(503).json({ message: 'Payment service not configured' });
        }

        try {
          const paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentIntentId);
          
          if (paymentIntent.status !== 'succeeded') {
            return res.status(400).json({ message: 'Card payment not completed' });
          }
        } catch (stripeError) {
          console.error('Stripe verification error:', stripeError);
          return res.status(400).json({ 
            message: 'Payment verification failed: ' + (stripeError.message || 'Unknown error')
          });
        }
      }
    }

    // Create payment record
    const payment = new Payment({
      userId,
      registrationId,
      eventType: registration.kind,
      eventId: registration.eventId,
      eventName: eventName, // Use the eventName we fetched from the event
      amount: eventPrice,
      paymentMethod: finalPaymentMethod,
      walletAmount,
      cardAmount,
      status: 'completed',
      stripePaymentIntentId: stripePaymentIntentId || null,
      transactionId: uuidv4(),
      metadata: {
        isMockPayment: stripePaymentIntentId?.startsWith('mock_') || false,
        cardDetails: cardDetails ? {
          lastFour: cardDetails.cardNumber ? cardDetails.cardNumber.slice(-4) : undefined,
          cardType: 'manual_input'
        } : undefined
      }
    });

    await payment.save();

    // === ADD PAYMENT RECEIPT EMAIL HERE ===
    // Send payment receipt email (ONLY for Student/Staff/TA/Professor event payments)
    await sendPaymentReceiptEmail(
      user.email,
      `${user.firstName} ${user.lastName}`,
      payment.amount,
      payment.transactionId,
      eventName, // Use the eventName we fetched
      new Date()
    );
    // === END EMAIL CODE ===

    // Deduct from wallet if used
    if (walletAmount > 0) {
      user.wallet.balance -= walletAmount;
      user.wallet.lastUpdated = new Date();
      await user.save();
    }

    // Update registration
    registration.paymentStatus = 'completed';
    registration.paymentId = payment._id;
    registration.amount = eventPrice;
    registration.paidAt = new Date();
    await registration.save();

    res.json({
      message: 'Payment successful',
      payment: {
        transactionId: payment.transactionId,
        amount: payment.amount,
        paymentMethod: payment.paymentMethod,
        walletAmount: payment.walletAmount,
        cardAmount: payment.cardAmount,
        isMockPayment: stripePaymentIntentId?.startsWith('mock_') || false
      },
      registration,
      walletBalance: user.wallet.balance
    });
  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({ message: error.message || 'Payment processing failed' });
  }
};

// Get user's wallet balance
exports.getWalletBalance = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await User.findById(userId).select('wallet');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Handle both wallet structures: number or object
    let balance, currency, lastUpdated;
    
    if (typeof user.wallet === 'number') {
      // Old structure: wallet is a number
      balance = user.wallet;
      currency = 'USD';
      lastUpdated = new Date();
    } else if (user.wallet && typeof user.wallet === 'object') {
      // New structure: wallet is an object
      balance = user.wallet.balance || 0;
      currency = user.wallet.currency || 'USD';
      lastUpdated = user.wallet.lastUpdated || new Date();
    } else {
      // No wallet structure
      balance = 0;
      currency = 'USD';
      lastUpdated = new Date();
    }

    res.json({
      balance,
      currency,
      lastUpdated
    });
  } catch (error) {
    console.error('Get wallet balance error:', error);
    res.status(500).json({ message: error.message || 'Failed to get wallet balance' });
  }
};

// Add funds to wallet (admin only or for testing)
exports.addFundsToWallet = async (req, res) => {
  try {
    const { userId, amount } = req.body;

    if (!userId || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid user ID and amount are required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.wallet) {
      user.wallet = { balance: 0, currency: 'USD', lastUpdated: new Date() };
    }

    user.wallet.balance += amount;
    user.wallet.lastUpdated = new Date();
    await user.save();

    res.json({
      message: 'Funds added successfully',
      balance: user.wallet.balance,
      currency: user.wallet.currency
    });
  } catch (error) {
    console.error('Add funds error:', error);
    res.status(500).json({ message: error.message || 'Failed to add funds' });
  }
};

// Get payment history
exports.getPaymentHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const { page = 1, limit = 10 } = req.query;

    const payments = await Payment.find({ userId }) // NO status filter here
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const count = await Payment.countDocuments({ userId });

    res.json({
      payments,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      total: count
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({ message: error.message || 'Failed to get payment history' });
  }
};

// Get payment details
exports.getPaymentDetails = async (req, res) => {
  try {
    const userId = req.user._id;
    const { paymentId } = req.params;

    const payment = await Payment.findOne({ _id: paymentId, userId })
      .populate('registrationId')
      .lean();

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    res.json({ payment });
  } catch (error) {
    console.error('Get payment details error:', error);
    res.status(500).json({ message: error.message || 'Failed to get payment details' });
  }
};

// Check if registration requires payment
exports.checkPaymentRequired = async (req, res) => {
  try {
    const { eventType, eventId } = req.params;
    
    const price = await getEventPrice(eventType, eventId);
    
    res.json({
      paymentRequired: price > 0,
      amount: price,
      currency: 'USD'
    });
  } catch (error) {
    console.error('Check payment required error:', error);
    res.status(500).json({ message: error.message || 'Failed to check payment requirement' });
  }
};

// Process vendor participation fee payment
exports.processVendorPayment = async (req, res) => {
  try {
    const userId = req.user._id;
    const { applicationId, applicationType, paymentMethod, useWallet, stripePaymentIntentId, cardDetails } = req.body;

    if (!applicationId || !applicationType) {
      return res.status(400).json({ message: 'Application ID and type are required' });
    }

    // Get the application
    const ApplicationModel = applicationType === 'bazaar' ? BazaarApplication : BoothApplication;
    const application = await ApplicationModel.findOne({ _id: applicationId, vendorId: userId });
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    // Check if already paid
    if (application.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Participation fee already paid' });
    }

    // Check if application is approved
    if (application.status !== 'approved') {
      return res.status(400).json({ message: 'Application must be approved before payment' });
    }

    const participationFee = application.participationFee || 0;
    if (participationFee === 0) {
      return res.status(400).json({ message: 'No participation fee required for this application' });
    }

    // Get vendor
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findById(userId);
    if (!vendor) {
      return res.status(404).json({ message: 'Vendor not found' });
    }

    // Check if vendor has a User account with wallet (vendors might have both)
    // First try to find User by email (vendors might have linked User accounts)
    const user = await User.findOne({ email: vendor.email });
    let walletBalance = 0;
    if (user && user.wallet) {
      walletBalance = user.wallet.balance || 0;
    }
    
    // If no User account found, vendors can still pay with card only

    let walletAmount = 0;
    let cardAmount = 0;
    let finalPaymentMethod = paymentMethod;

    // Calculate payment split
    if (useWallet && walletBalance > 0) {
      walletAmount = Math.min(walletBalance, participationFee);
      cardAmount = participationFee - walletAmount;
      
      if (cardAmount > 0) {
        finalPaymentMethod = 'mixed';
      } else {
        finalPaymentMethod = 'wallet';
      }
    } else {
      cardAmount = participationFee;
      finalPaymentMethod = 'card';
    }

    // Verify payment if card is used
    if (cardAmount > 0) {
      if (!stripePaymentIntentId) {
        return res.status(400).json({ message: 'Payment intent ID required for card payment' });
      }

      // Handle mock payment intents
      if (stripePaymentIntentId.startsWith('mock_')) {
        console.warn('Mock payment intent detected - allowing payment for testing');
        
        // Validate mock payment if card details provided
        if (cardDetails && cardDetails.cardNumber) {
          try {
            await validateMockPayment(cardDetails.cardNumber, cardAmount);
          } catch (mockError) {
            return res.status(400).json({ message: mockError.message });
          }
        }
      } else {
        // Real Stripe verification
        if (!stripe) {
          return res.status(503).json({ message: 'Payment service not configured' });
        }

        try {
          const paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentIntentId);
          
          if (paymentIntent.status !== 'succeeded') {
            return res.status(400).json({ message: 'Card payment not completed' });
          }
        } catch (stripeError) {
          console.error('Stripe verification error:', stripeError);
          return res.status(400).json({ 
            message: 'Payment verification failed: ' + (stripeError.message || 'Unknown error')
          });
        }
      }
    }

    // Create payment record
    const eventName = applicationType === 'bazaar' 
      ? (await require('../models/Bazaar').findById(application.bazaarId))?.name || 'Bazaar Participation'
      : 'Booth Setup';
    
    const payment = new Payment({
      userId,
      eventType: applicationType === 'bazaar' ? 'bazaar' : 'booth',
      eventId: applicationId,
      eventName: eventName,
      amount: participationFee,
      paymentMethod: finalPaymentMethod,
      walletAmount,
      cardAmount,
      status: 'completed',
      stripePaymentIntentId: stripePaymentIntentId || null,
      transactionId: uuidv4(),
      metadata: {
        applicationType,
        applicationId: applicationId.toString(),
        isMockPayment: stripePaymentIntentId?.startsWith('mock_') || false
      }
    });

    await payment.save();

    // Send payment receipt email to vendor
     await sendPaymentReceiptEmail(
       vendor.email,
       vendor.companyName,
       payment.amount,
       payment.transactionId,
       eventName,
       new Date()
     );

    // Deduct from wallet if used
    if (walletAmount > 0 && user) {
      user.wallet.balance -= walletAmount;
      user.wallet.lastUpdated = new Date();
      await user.save();
    }

    // Update application payment status
    application.paymentStatus = 'completed';
    application.paymentId = payment._id;
    await application.save();

    res.json({
      message: 'Payment successful',
      payment: {
        transactionId: payment.transactionId,
        amount: payment.amount,
        paymentMethod: payment.paymentMethod,
        walletAmount: payment.walletAmount,
        cardAmount: payment.cardAmount,
        isMockPayment: stripePaymentIntentId?.startsWith('mock_') || false
      },
      application: {
        id: application._id,
        paymentStatus: application.paymentStatus
      },
      walletBalance: user ? user.wallet.balance : 0
    });
  } catch (error) {
    console.error('Process vendor payment error:', error);
    res.status(500).json({ message: error.message || 'Payment processing failed' });
  }
};

// Create payment intent for vendor participation fee
exports.createVendorPaymentIntent = async (req, res) => {
  try {
    const userId = req.user._id;
    const { applicationId, applicationType, amount } = req.body;

    if (!applicationId || !applicationType) {
      return res.status(400).json({ message: 'Application ID and type are required' });
    }

    // Verify application belongs to user
    const ApplicationModel = applicationType === 'bazaar' ? BazaarApplication : BoothApplication;
    const application = await ApplicationModel.findOne({ _id: applicationId, vendorId: userId });
    
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    if (application.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Application already paid' });
    }

    // Use amount from request or from application
    const paymentAmount = amount || application.participationFee || 0;
    if (paymentAmount <= 0) {
      return res.status(400).json({ message: 'Invalid payment amount' });
    }

    // If Stripe is not configured, return a mock payment intent for testing
    if (!stripe) {
      console.warn('Stripe not configured, returning mock payment intent');
      return res.json({
        clientSecret: 'mock_client_secret_' + Date.now(),
        paymentIntentId: 'mock_payment_intent_' + Date.now(),
        mock: true
      });
    }

    // Create Stripe payment intent
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(paymentAmount * 100), // Convert to cents
        currency: 'usd',
        metadata: {
          applicationId: applicationId.toString(),
          userId: userId.toString(),
          applicationType: applicationType
        }
      });

      res.json({
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      });
    } catch (stripeError) {
      console.error('Stripe API error:', stripeError);
      
      // Fall back to mock mode on Stripe errors
      if (stripeError.type === 'StripeAuthenticationError' || stripeError.code === 'invalid_api_key') {
        console.warn('Stripe authentication failed, falling back to mock mode');
        return res.json({
          clientSecret: 'mock_client_secret_' + Date.now(),
          paymentIntentId: 'mock_payment_intent_' + Date.now(),
          mock: true
        });
      }
      
      return res.status(500).json({ 
        message: 'Payment service error: ' + (stripeError.message || 'Failed to create payment intent'),
        error: stripeError.type || 'stripe_error'
      });
    }
  } catch (error) {
    console.error('Create vendor payment intent error:', error);
    res.status(500).json({ message: error.message || 'Failed to create payment intent' });
  }
};

// Top up wallet with Stripe (user self-service)
exports.topUpWallet = async (req, res) => {
  try {
    const userId = req.user._id;
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid amount is required' });
    }

    // Minimum top-up amount
    if (amount < 1) {
      return res.status(400).json({ message: 'Minimum top-up amount is $1' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Initialize wallet if it doesn't exist
    if (!user.wallet) {
      user.wallet = { balance: 0, currency: 'USD', lastUpdated: new Date() };
    }

    // For now, simulate successful Stripe payment
    // In production, you would create a Stripe payment intent here
    // and verify it before adding funds
    
    // Add funds to wallet
    user.wallet.balance += amount;
    user.wallet.lastUpdated = new Date();
    await user.save();

    // Create payment record for wallet top-up
    const payment = new Payment({
      userId,
      eventType: 'wallet_topup',
      eventName: 'Wallet Top-up',
      amount,
      paymentMethod: 'card',
      walletAmount: 0,
      cardAmount: amount,
      status: 'completed',
      transactionId: uuidv4(),
      metadata: {
        isMockPayment: true
      }
    });

    await payment.save();

    res.json({
      message: 'Wallet topped up successfully',
      balance: user.wallet.balance,
      currency: user.wallet.currency,
      transaction: {
        transactionId: payment.transactionId,
        amount: payment.amount,
        timestamp: payment.createdAt
      }
    });
  } catch (error) {
    console.error('Top up wallet error:', error);
    res.status(500).json({ message: error.message || 'Failed to top up wallet' });
  }
};

// Cancel registration and process refund
exports.cancelRegistration = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId } = req.body;

    if (!registrationId) {
      return res.status(400).json({ message: 'Registration ID is required' });
    }

    // Get registration
    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify the registration belongs to the user
    if (!registration.userId.equals(userId)) {
      return res.status(403).json({ message: 'Not authorized to cancel this registration' });
    }

    // Check if registration is already cancelled
    if (registration.paymentStatus === 'cancelled') {
      return res.status(400).json({ message: 'Registration already cancelled' });
    }

    // Check if payment was completed
    if (registration.paymentStatus !== 'completed') {
      return res.status(400).json({ message: 'Only paid registrations can be cancelled' });
    }

    // Get event details to check cancellation deadline
    const Model = EVENT_MODELS[registration.kind];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid event type' });
    }

    const event = await Model.findById(registration.eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if there are still 2 weeks until the event
    const eventStart = event.startDate || event.eventStartDate;
    if (!eventStart) {
      return res.status(400).json({ message: 'Event start date not found' });
    }

    const twoWeeksBeforeEvent = new Date(eventStart);
    twoWeeksBeforeEvent.setDate(twoWeeksBeforeEvent.getDate() - 14);
    
    const now = new Date();
    if (now > twoWeeksBeforeEvent) {
      return res.status(400).json({ 
        message: 'Cancellation not allowed. Must cancel at least 2 weeks before the event' 
      });
    }

    // Get payment record
    const payment = await Payment.findOne({ registrationId });
    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    // Get user for wallet refund
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let refundAmount = 0;
    let refundDetails = {};

    // Calculate refund amount (full refund for cancellations 2 weeks before)
    if (payment.walletAmount > 0) {
      refundAmount += payment.walletAmount;
      refundDetails.walletRefund = payment.walletAmount;
    }

    // For card payments, we'll refund to wallet as credit
    if (payment.cardAmount > 0) {
      refundAmount += payment.cardAmount;
      refundDetails.cardRefund = payment.cardAmount;
      refundDetails.refundMethod = 'wallet_credit';
    }

    // Update user's wallet
    if (!user.wallet) {
      user.wallet = { balance: 0, currency: 'USD', lastUpdated: new Date() };
    }

    user.wallet.balance += refundAmount;
    user.wallet.lastUpdated = new Date();

    // Update registration status
    registration.paymentStatus = 'cancelled';
    registration.cancelledAt = new Date();
    registration.refundAmount = refundAmount;

    // Update payment status
    payment.status = 'refunded';
    payment.refundAmount = refundAmount;
    payment.refundedAt = new Date();
    payment.refundDetails = refundDetails;

    // Save all changes in a transaction
    await Promise.all([
      user.save(),
      registration.save(),
      payment.save()
    ]);

    res.json({
      message: 'Registration cancelled successfully',
      refund: {
        amount: refundAmount,
        currency: 'USD',
        walletAmount: refundDetails.walletRefund || 0,
        cardAmount: refundDetails.cardRefund || 0,
        refundMethod: refundDetails.refundMethod,
        newWalletBalance: user.wallet.balance
      },
      registration: {
        id: registration._id,
        status: registration.paymentStatus,
        eventName: registration.eventName,
        cancelledAt: registration.cancelledAt
      }
    });

  } catch (error) {
    console.error('Cancel registration error:', error);
    res.status(500).json({ message: error.message || 'Failed to cancel registration' });
  }
};

// Get cancellation eligibility
exports.getCancellationEligibility = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId } = req.params;

    const registration = await Registration.findById(registrationId);
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    if (!registration.userId.equals(userId)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Check if already cancelled
    if (registration.paymentStatus === 'cancelled') {
      return res.json({
        eligible: false,
        reason: 'Registration already cancelled',
        canCancel: false
      });
    }

    // Check if payment was completed
    if (registration.paymentStatus !== 'completed') {
      return res.json({
        eligible: false,
        reason: 'Only paid registrations can be cancelled',
        canCancel: false
      });
    }

    // Get event details
    const Model = EVENT_MODELS[registration.kind];
    if (!Model) {
      return res.json({
        eligible: false,
        reason: 'Invalid event type',
        canCancel: false
      });
    }

    const event = await Model.findById(registration.eventId);
    if (!event) {
      return res.json({
        eligible: false,
        reason: 'Event not found',
        canCancel: false
      });
    }

    const eventStart = event.startDate || event.eventStartDate;
    if (!eventStart) {
      return res.json({
        eligible: false,
        reason: 'Event start date not found',
        canCancel: false
      });
    }

    // Calculate 2 weeks before event
    const twoWeeksBeforeEvent = new Date(eventStart);
    twoWeeksBeforeEvent.setDate(twoWeeksBeforeEvent.getDate() - 14);
    
    const now = new Date();
    const isEligible = now <= twoWeeksBeforeEvent;

    // Get payment for refund amount calculation
    const payment = await Payment.findOne({ registrationId });
    const refundAmount = payment ? (payment.walletAmount + payment.cardAmount) : 0;

    return res.json({
      eligible: isEligible,
      canCancel: isEligible,
      eventStart: eventStart,
      cancellationDeadline: twoWeeksBeforeEvent,
      timeRemaining: isEligible ? (twoWeeksBeforeEvent - now) : 0,
      refundAmount: refundAmount,
      reason: isEligible ? 
        'Eligible for cancellation with full refund' : 
        'Cancellation not allowed. Must cancel at least 2 weeks before the event'
    });

  } catch (error) {
    console.error('Get cancellation eligibility error:', error);
    res.status(500).json({ message: error.message || 'Failed to check cancellation eligibility' });
  }
};