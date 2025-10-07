const jwt = require('jsonwebtoken');
const User = require('../models/User'); // adjust path if your User model lives elsewhere

module.exports = async function requireAuth(req, res, next) {
  try {
    // Expect: Authorization: Bearer <token>
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Missing Authorization token' });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Handle either payload.sub or payload.id depending on your signToken()
    const userId = payload.sub || payload.id;
    if (!userId) return res.status(401).json({ message: 'Invalid token payload' });

    const user = await User.findById(userId).select('_id name email role');
    if (!user) return res.status(401).json({ message: 'User not found' });

    req.user = user; // attach for downstream handlers if needed
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};
