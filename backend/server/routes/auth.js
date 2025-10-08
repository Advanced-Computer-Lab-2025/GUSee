router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if user exists and is active
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Check if user is pending approval
    if (user.status === 'pending') {
      return res.status(400).json({ 
        message: 'Your account is pending admin approval. Please wait for approval email.' 
      });
    }

    // Check if user is blocked
    if (user.status === 'blocked') {
      return res.status(400).json({ 
        message: 'Your account has been blocked. Please contact administrator.' 
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Check if email is verified
    if (!user.emailVerified) {
      return res.status(400).json({ 
        message: 'Please verify your email before logging in.' 
      });
    }

    // Generate session and proceed with login...
    // Your existing login logic here

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});