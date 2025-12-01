const express = require('express');
const router = express.Router();
const { 
  signup, 
  login, 
  logout, 
  createAdminAccount,
  deleteAdminAccount,
  updateUserStatus,
  getPendingRegistrationRequests,
  approveRegistrationRequest,
  rejectRegistrationRequest,
  approveVendor,
  rejectVendor,
  getAllUsers
} = require('../controllers/authController');
const requireAdmin = require('../middleware/requireAdmin');

router.post('/signup', signup);

router.post('/login', login);

router.post('/logout', logout);

// Admin-only routes
router.post('/create-admin-account', requireAdmin, createAdminAccount);
router.get('/registration-requests', requireAdmin, getPendingRegistrationRequests);
router.post('/registration-requests/:requestId/approve', requireAdmin, approveRegistrationRequest);
router.post('/registration-requests/:requestId/reject', requireAdmin, rejectRegistrationRequest);
router.post('/vendors/:vendorId/approve', requireAdmin, approveVendor);
router.post('/vendors/:vendorId/reject', requireAdmin, rejectVendor);
router.get('/users', requireAdmin, getAllUsers);
router.put('/users/:userId/status', requireAdmin, updateUserStatus);
router.delete('/users/:userId', requireAdmin, deleteAdminAccount);

module.exports = router;
