const mongoose = require('mongoose');
const User = require('../models/User');
const { sendVerificationEmail } = require('../utils/emailService'); 

// Verify email 
const verifyEmail = async (req, res) => {
  try {
    const userId = req.query.userId || req.params.userId || req.body.userId;

    console.log('🔍 Verification attempt for user ID:', userId);

    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid user ID format' });
    }

    const user = await User.findById(userId);

    console.log('👤 User found:', user ? user.email : 'None');

    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified' });
    }

    // Simply mark as verified
    user.isEmailVerified = true;
    await user.save();

    console.log('✅ Email verified for:', user.email);

    return res.redirect('http://localhost:5173/login');

  } catch (err) {
    console.error('❌ Verification error:', err);
    res.status(500).json({ message: 'Server error during email verification' });
  }
};

// Resend verification email 
const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'Email is already verified' });
    }

    // Send email with user ID
    const emailSent = await sendVerificationEmail(email, user._id, user.role);
    
    if (!emailSent) {
      return res.status(500).json({ message: 'Failed to send verification email' });
    }

    res.status(200).json({ message: 'Verification email sent successfully' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error while resending verification' });
  }
};

module.exports = {
  verifyEmail,
  resendVerification
};