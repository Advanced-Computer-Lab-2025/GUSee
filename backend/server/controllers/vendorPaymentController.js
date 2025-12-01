const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Payment = require('../models/Payment');
const VendorBazaarApplication = require('../models/VendorBazaarApplication');
const VendorBoothApplication = require('../models/VendorBoothApplication');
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
    const { applicationId, applicationType = 'bazaar' } = req.body; // Default to 'bazaar' for backward compatibility
    const vendorId = req.user._id;

    // Find application (bazaar or booth)
    let application = null;
    let isBooth = false;
    
    if (applicationType === 'booth') {
      application = await VendorBoothApplication.findById(applicationId)
        .populate('vendorId');
      isBooth = true;
    } else {
      application = await VendorBazaarApplication.findById(applicationId)
        .populate('vendorId')
        .populate('bazaarId');
    }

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
      const metadata = {
        vendorId: vendorId.toString(),
        applicationId: applicationId.toString(),
        applicationType: applicationType,
        eventType: isBooth ? 'booth' : 'bazaar'
      };
      
      if (!isBooth && application.bazaarId) {
        metadata.bazaarId = application.bazaarId._id.toString();
      }
      
      paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency: 'usd',
        metadata: metadata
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
      eventType: isBooth ? 'booth' : 'bazaar',
      eventId: isBooth ? null : application.bazaarId._id,
      eventTypeModel: isBooth ? 'VendorBoothApplication' : 'VendorBazaarApplication',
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
    const { paymentId } = req.params; // Get from URL parameter
    const { paymentIntentId } = req.body; // Get from request body
    const vendorId = req.user._id;

    console.log('🔄 [CONFIRM PAYMENT] Starting payment confirmation:', { paymentId, paymentIntentId, vendorId });

    // Find payment
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      console.error('❌ [CONFIRM PAYMENT] Payment not found:', paymentId);
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    console.log('✅ [CONFIRM PAYMENT] Payment found:', {
      paymentId: payment._id,
      eventTypeModel: payment.eventTypeModel,
      applicationId: payment.applicationId,
      amount: payment.amount
    });

    // Verify vendor owns this payment
    if (payment.userId.toString() !== vendorId.toString()) {
      console.error('❌ [CONFIRM PAYMENT] Unauthorized - vendor mismatch');
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Retrieve payment intent from Stripe
    console.log('🔄 [CONFIRM PAYMENT] Retrieving payment intent from Stripe...');
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    console.log('✅ [CONFIRM PAYMENT] Payment intent status:', paymentIntent.status);

    if (paymentIntent.status === 'succeeded') {
      // Update payment record
      payment.status = 'completed';
      payment.stripeChargeId = paymentIntent.latest_charge;
      payment.paidAt = new Date();
      await payment.save();
      console.log('✅ [CONFIRM PAYMENT] Payment record updated');

      // Update application (bazaar or booth)
      let application = null;
      let eventName = '';
      
      try {
        if (payment.eventTypeModel === 'VendorBoothApplication') {
          console.log('🔄 [CONFIRM PAYMENT] Finding booth application:', payment.applicationId);
          application = await VendorBoothApplication.findById(payment.applicationId)
            .populate('vendorId');
          if (application) {
            application.paymentStatus = 'paid';
            application.paymentId = payment._id;
            await application.save();
            eventName = `Booth at ${application.location}`;
            console.log('✅ [CONFIRM PAYMENT] Booth application updated:', eventName);
          } else {
            console.error('❌ [CONFIRM PAYMENT] Booth application not found:', payment.applicationId);
          }
        } else {
          console.log('🔄 [CONFIRM PAYMENT] Finding bazaar application:', payment.applicationId);
          application = await VendorBazaarApplication.findById(payment.applicationId)
            .populate('bazaarId')
            .populate('vendorId');
          if (application) {
            application.paymentStatus = 'paid';
            application.paymentId = payment._id;
            await application.save();
            eventName = application.bazaarId ? application.bazaarId.name : 'Bazaar';
            console.log('✅ [CONFIRM PAYMENT] Bazaar application updated:', eventName);
          } else {
            console.error('❌ [CONFIRM PAYMENT] Bazaar application not found:', payment.applicationId);
          }
        }
      } catch (appError) {
        console.error('❌ [CONFIRM PAYMENT] Error updating application:', appError);
        // Continue even if application update fails - payment is already processed
      }

      // Send receipt email
      if (application && application.vendorId) {
        try {
          await sendPaymentReceiptEmail(
            application.vendorId.email,
            application.vendorId.companyName,
            payment.amount,
            payment.transactionId,
            eventName,
            payment.paidAt,
            'stripe'
          );
          console.log('✅ [CONFIRM PAYMENT] Receipt email sent');
        } catch (emailError) {
          console.error('❌ [CONFIRM PAYMENT] Error sending email:', emailError);
          // Continue even if email fails - payment is already processed
        }
      } else {
        console.warn('⚠️ [CONFIRM PAYMENT] Cannot send email - application or vendor not found');
      }

      console.log('✅ [CONFIRM PAYMENT] Payment confirmation successful');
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
      console.error('❌ [CONFIRM PAYMENT] Payment intent status is not succeeded:', paymentIntent.status);
      payment.status = 'failed';
      await payment.save();

      res.status(400).json({
        success: false,
        message: `Payment ${paymentIntent.status}. Please try again.`
      });
    }

  } catch (err) {
    console.error('❌ [CONFIRM PAYMENT] Error confirming Stripe payment:', err);
    console.error('❌ [CONFIRM PAYMENT] Error stack:', err.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Server error confirming payment',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Pay with wallet for vendor application
const payWithWallet = async (req, res) => {
  try {
    const { applicationId, applicationType = 'bazaar' } = req.body; // Default to 'bazaar' for backward compatibility
    const vendorId = req.user._id;

    // Find application (bazaar or booth)
    let application = null;
    let isBooth = false;
    
    if (applicationType === 'booth') {
      application = await VendorBoothApplication.findById(applicationId)
        .populate('vendorId');
      isBooth = true;
    } else {
      application = await VendorBazaarApplication.findById(applicationId)
        .populate('vendorId')
        .populate('bazaarId');
    }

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

    // Get vendor with wallet
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    // Check wallet balance
    const walletBalance = vendor.wallet?.balance || 0;
    if (walletBalance < amount) {
      return res.status(400).json({ 
        success: false,
        message: `Insufficient wallet balance. You have $${walletBalance.toFixed(2)}, but need $${amount.toFixed(2)}.` 
      });
    }

    // Create payment record
    const transactionId = generateTransactionId();
    const payment = new Payment({
      userId: vendorId,
      userTypeModel: 'Vendor',
      applicationId: applicationId,
      eventType: isBooth ? 'booth' : 'bazaar',
      eventId: isBooth ? null : application.bazaarId._id,
      eventTypeModel: isBooth ? 'VendorBoothApplication' : 'VendorBazaarApplication',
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
    vendor.wallet = vendor.wallet || { balance: 0, currency: 'USD', lastUpdated: new Date() };
    vendor.wallet.balance -= amount;
    vendor.wallet.lastUpdated = new Date();
    await vendor.save();

    // Update application
    application.paymentStatus = 'paid';
    application.paymentId = payment._id;
    await application.save();

    // Get event details for email
    let eventName = '';
    if (isBooth) {
      eventName = `Booth at ${application.location}`;
    } else {
      eventName = application.bazaarId ? application.bazaarId.name : 'Bazaar';
    }

    // Send receipt email
    if (vendor.email) {
      await sendPaymentReceiptEmail(
        vendor.email,
        vendor.companyName,
        amount,
        transactionId,
        eventName,
        payment.paidAt,
        'wallet'
      );
    }

    console.log(`✅ Wallet payment completed: $${amount} for ${isBooth ? 'booth' : 'bazaar'} application ${applicationId}`);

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
      walletBalance: vendor.wallet.balance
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
    const { applicationType = 'bazaar' } = req.query; // Default to 'bazaar' for backward compatibility
    const vendorId = req.user._id;

    // Find application (bazaar or booth)
    let application = null;
    if (applicationType === 'booth') {
      application = await VendorBoothApplication.findById(applicationId);
    } else {
      application = await VendorBazaarApplication.findById(applicationId);
    }
    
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

    // Get vendor wallet balance
    const vendor = await Vendor.findById(vendorId);
    const walletBalance = vendor?.wallet?.balance || 0;

    res.status(200).json({
      success: true,
      paymentStatus: paymentStatus,
      participationFee: application.participationFee || 0,
      paymentDeadline: application.paymentDeadline,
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
    res.status(500).json({ success: false, message: 'Server error getting payment status' });
  }
};

// Get vendor wallet information including balance and transaction history
const getVendorWalletInfo = async (req, res) => {
  try {
    const vendorId = req.user._id;

    // Get vendor with wallet
    const vendor = await Vendor.findById(vendorId);
    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const walletBalance = vendor.wallet?.balance || 0;

    // Get all payments for this vendor (for transaction history)
    const allPayments = await Payment.find({
      userId: vendorId,
      userTypeModel: 'Vendor'
    })
      .sort({ paidAt: -1, createdAt: -1 }); // Most recent first

    // Calculate total spent
    const totalSpent = allPayments
      .filter(p => p.status === 'completed')
      .reduce((sum, payment) => sum + (payment.amount || 0), 0);

    // Format transaction history (both payments and refunds)
    const transactionHistory = await Promise.all(allPayments.map(async (payment) => {
      let eventName = 'Application';
      let eventType = payment.eventType || 'unknown';

      // Get event/application details
      if (payment.eventType === 'bazaar' && payment.eventId) {
        const Bazaar = require('../models/Bazaar');
        const bazaar = await Bazaar.findById(payment.eventId);
        if (bazaar) eventName = bazaar.name;
      } else if (payment.eventType === 'booth' && payment.applicationId) {
        const VendorBoothApplication = require('../models/VendorBoothApplication');
        const boothApp = await VendorBoothApplication.findById(payment.applicationId);
        if (boothApp) {
          eventName = `Booth at ${boothApp.location || 'Platform'}`;
        }
      } else if (payment.applicationId) {
        const VendorBazaarApplication = require('../models/VendorBazaarApplication');
        const bazaarApp = await VendorBazaarApplication.findById(payment.applicationId);
        if (bazaarApp && bazaarApp.bazaarId) {
          const Bazaar = require('../models/Bazaar');
          const bazaar = await Bazaar.findById(bazaarApp.bazaarId);
          if (bazaar) eventName = bazaar.name;
        }
      }

      return {
        id: payment._id,
        transactionId: payment.transactionId,
        amount: payment.amount,
        eventName: eventName,
        eventType: eventType,
        status: payment.status,
        paymentMethod: payment.paymentMethod,
        paidAt: payment.paidAt,
        refundedAt: payment.refundedAt,
        refundReason: payment.refundReason
      };
    }));

    res.status(200).json({
      success: true,
      wallet: {
        balance: walletBalance,
        currency: vendor.wallet?.currency || 'USD',
        lastUpdated: vendor.wallet?.lastUpdated
      },
      transactions: {
        totalSpent: totalSpent,
        count: allPayments.length,
        history: transactionHistory
      }
    });

  } catch (err) {
    console.error('Error getting vendor wallet info:', err);
    res.status(500).json({ success: false, message: 'Server error getting wallet information' });
  }
};

// Create Stripe payment intent for vendor wallet top-up
const createVendorWalletTopUpIntent = async (req, res) => {
  try {
    const { amount } = req.body;
    const vendorId = req.user._id;

    console.log('🔄 [VENDOR WALLET TOP-UP] Creating payment intent:', { amount, vendorId });

    // Validate amount
    if (!amount || amount <= 0) {
      console.error('❌ [VENDOR WALLET TOP-UP] Invalid amount:', amount);
      return res.status(400).json({ 
        success: false,
        message: 'Amount must be greater than 0' 
      });
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      console.error('❌ [VENDOR WALLET TOP-UP] Invalid amount format:', amount);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid amount format' 
      });
    }

    if (amountNum > 10000) {
      console.error('❌ [VENDOR WALLET TOP-UP] Amount exceeds maximum:', amountNum);
      return res.status(400).json({ 
        success: false,
        message: 'Maximum top-up amount is $10,000' 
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
      const amountInCents = Math.round(amountNum * 100);
      console.log('🔄 [VENDOR WALLET TOP-UP] Creating Stripe payment intent for amount:', amountNum, 'cents:', amountInCents);
      
      paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: 'usd',
        metadata: {
          vendorId: vendorId.toString(),
          type: 'vendor_wallet_topup'
        }
      });

      console.log('✅ [VENDOR WALLET TOP-UP] Stripe payment intent created:', paymentIntent.id);
    } catch (stripeError) {
      console.error('❌ [VENDOR WALLET TOP-UP] Stripe API error:', stripeError);
      console.error('❌ [VENDOR WALLET TOP-UP] Stripe error details:', {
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
        userId: vendorId,
        userTypeModel: 'Vendor',
        amount: amountNum,
        currency: 'USD',
        paymentMethod: 'stripe',
        status: 'pending',
        stripePaymentIntentId: paymentIntent.id,
        transactionId: transactionId,
        metadata: { type: 'vendor_wallet_topup' } // Set metadata before validation
      });

      await payment.save();

      console.log('✅ [VENDOR WALLET TOP-UP] Payment record created:', payment._id);

      res.status(200).json({
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentId: payment._id.toString(),
        amount: amountNum
      });
    } catch (paymentError) {
      console.error('❌ [VENDOR WALLET TOP-UP] Error creating payment record:', paymentError);
      console.error('❌ [VENDOR WALLET TOP-UP] Payment error details:', {
        message: paymentError.message,
        stack: paymentError.stack
      });
      // Payment intent was created but we couldn't save the record
      res.status(200).json({
        success: true,
        clientSecret: paymentIntent.client_secret,
        paymentId: null, // Will be set during confirmation
        amount: amountNum,
        warning: 'Payment record creation had issues, but payment intent is ready'
      });
    }

  } catch (err) {
    console.error('❌ [VENDOR WALLET TOP-UP] Error creating wallet top-up intent:', err);
    console.error('❌ [VENDOR WALLET TOP-UP] Error stack:', err.stack);
    res.status(500).json({ 
      success: false, 
      message: 'Server error creating payment intent',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Confirm vendor wallet top-up payment
const confirmVendorWalletTopUp = async (req, res) => {
  try {
    const { paymentId, paymentIntentId } = req.body;
    const vendorId = req.user._id;

    console.log('🔄 [VENDOR WALLET TOP-UP] Confirming payment:', { paymentId, paymentIntentId, vendorId });

    // Validate inputs
    if (!paymentId) {
      console.error('❌ [VENDOR WALLET TOP-UP] Payment ID is missing');
      return res.status(400).json({ success: false, message: 'Payment ID is required' });
    }

    if (!paymentIntentId) {
      console.error('❌ [VENDOR WALLET TOP-UP] Payment Intent ID is missing');
      return res.status(400).json({ success: false, message: 'Payment Intent ID is required' });
    }

    // Find payment
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      console.error('❌ [VENDOR WALLET TOP-UP] Payment not found:', paymentId);
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    // Verify vendor owns this payment
    if (payment.userId.toString() !== vendorId.toString()) {
      console.error('❌ [VENDOR WALLET TOP-UP] Unauthorized - vendor mismatch');
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Verify this is a vendor wallet top-up
    let paymentType = null;
    if (payment.metadata) {
      if (typeof payment.metadata.get === 'function') {
        paymentType = payment.metadata.get('type');
      } else if (payment.metadata.type) {
        paymentType = payment.metadata.type;
      } else if (payment.metadata instanceof Map) {
        paymentType = payment.metadata.get('type');
      }
    }
    
    console.log('🔍 [VENDOR WALLET TOP-UP] Payment metadata:', payment.metadata);
    console.log('🔍 [VENDOR WALLET TOP-UP] Payment type:', paymentType);
    
    if (paymentType !== 'vendor_wallet_topup') {
      console.warn('⚠️ [VENDOR WALLET TOP-UP] Payment type mismatch, continuing anyway');
    }

    // Retrieve payment intent from Stripe
    console.log('🔄 [VENDOR WALLET TOP-UP] Retrieving payment intent from Stripe...');
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    console.log('✅ [VENDOR WALLET TOP-UP] Payment intent status:', paymentIntent.status);

    if (paymentIntent.status === 'succeeded') {
      // Update payment record
      payment.status = 'completed';
      payment.stripeChargeId = paymentIntent.latest_charge;
      payment.paidAt = new Date();
      await payment.save();
      console.log('✅ [VENDOR WALLET TOP-UP] Payment record updated');

      // Get vendor and add funds to wallet
      const vendor = await Vendor.findById(vendorId);
      if (!vendor) {
        console.error('❌ [VENDOR WALLET TOP-UP] Vendor not found:', vendorId);
        return res.status(404).json({ success: false, message: 'Vendor not found' });
      }

      console.log('🔄 [VENDOR WALLET TOP-UP] Current wallet balance:', vendor.wallet?.balance || 0);
      console.log('🔄 [VENDOR WALLET TOP-UP] Adding amount:', payment.amount);

      // Add funds to wallet
      if (!vendor.wallet) {
        vendor.wallet = {
          balance: 0,
          currency: 'USD',
          lastUpdated: new Date()
        };
      }
      
      const oldBalance = vendor.wallet.balance || 0;
      vendor.wallet.balance = oldBalance + payment.amount;
      vendor.wallet.lastUpdated = new Date();
      
      // Mark wallet as modified to ensure Mongoose saves it
      vendor.markModified('wallet');
      
      await vendor.save();

      console.log(`✅ [VENDOR WALLET TOP-UP] Added $${payment.amount} to wallet. Old balance: $${oldBalance}, New balance: $${vendor.wallet.balance}`);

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
        walletBalance: vendor.wallet.balance
      });
    } else {
      // Payment failed
      console.error('❌ [VENDOR WALLET TOP-UP] Payment intent status is not succeeded:', paymentIntent.status);
      payment.status = 'failed';
      await payment.save();

      res.status(400).json({
        success: false,
        message: `Payment ${paymentIntent.status}. Please try again.`
      });
    }

  } catch (err) {
    console.error('❌ [VENDOR WALLET TOP-UP] Error confirming payment:', err);
    console.error('❌ [VENDOR WALLET TOP-UP] Error stack:', err.stack);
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
  getVendorWalletInfo,
  createVendorWalletTopUpIntent,
  confirmVendorWalletTopUp
};

