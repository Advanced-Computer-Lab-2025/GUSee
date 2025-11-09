const Payment = require('../models/Payment');
const Registration = require('../models/Registration');
const User = require('../models/User');
const Workshop = require('../models/Workshop');
const Trip = require('../models/Trip');
const { v4: uuidv4 } = require('uuid');

// Initialize Stripe (will be configured with environment variables)
let stripe;
try {
  stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
} catch (error) {
  console.warn('Stripe not configured. Payment features will be limited.');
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

// Create payment intent for Stripe
exports.createPaymentIntent = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId, amount } = req.body;

    if (!registrationId || !amount) {
      return res.status(400).json({ message: 'Registration ID and amount are required' });
    }

    // Verify registration exists and belongs to user
    const registration = await Registration.findOne({ _id: registrationId, userId });
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Registration already paid' });
    }

    if (!stripe) {
      return res.status(503).json({ message: 'Payment service not configured' });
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
    res.status(500).json({ message: error.message || 'Failed to create payment intent' });
  }
};

// Process payment (wallet or card)
exports.processPayment = async (req, res) => {
  try {
    const userId = req.user._id;
    const { registrationId, paymentMethod, useWallet, stripePaymentIntentId } = req.body;

    if (!registrationId) {
      return res.status(400).json({ message: 'Registration ID is required' });
    }

    // Get registration
    const registration = await Registration.findOne({ _id: registrationId, userId });
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Check if already paid
    if (registration.paymentStatus === 'completed') {
      return res.status(400).json({ message: 'Registration already paid' });
    }

    // Get event price
    const eventPrice = await getEventPrice(registration.kind, registration.eventId);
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

    // Verify Stripe payment if card is used
    if (cardAmount > 0) {
      if (!stripePaymentIntentId) {
        return res.status(400).json({ message: 'Stripe payment intent ID required for card payment' });
      }

      if (!stripe) {
        return res.status(503).json({ message: 'Payment service not configured' });
      }

      const paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentIntentId);
      
      if (paymentIntent.status !== 'succeeded') {
        return res.status(400).json({ message: 'Card payment not completed' });
      }
    }

    // Create payment record
    const payment = new Payment({
      userId,
      registrationId,
      eventType: registration.kind,
      eventId: registration.eventId,
      eventName: registration.eventName,
      amount: eventPrice,
      paymentMethod: finalPaymentMethod,
      walletAmount,
      cardAmount,
      status: 'completed',
      stripePaymentIntentId: stripePaymentIntentId || null,
      transactionId: uuidv4()
    });

    await payment.save();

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
        cardAmount: payment.cardAmount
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

    res.json({
      balance: user.wallet?.balance || 0,
      currency: user.wallet?.currency || 'USD',
      lastUpdated: user.wallet?.lastUpdated || new Date()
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

    const payments = await Payment.find({ userId })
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
      transactionId: uuidv4()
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
