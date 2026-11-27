const express = require('express');
const { authenticateUser, authorizeRoles, checkAccountStatus } = require('../middleware/auth');
const {
  approvePharmacy,
  suspendPharmacy,
  listPharmacies,
  getAdminDashboard,
} = require('../controllers/adminController');

const router = express.Router();

// All admin routes require: valid token + ADMIN role + ACTIVE status
const adminOnly = [authenticateUser, authorizeRoles('ADMIN'), checkAccountStatus];

// GET /api/v1/admin/dashboard
router.get('/dashboard', ...adminOnly, getAdminDashboard);

// Pharmacy management endpoints
router.get('/pharmacies', ...adminOnly, listPharmacies);
router.patch('/pharmacies/:id/approve', ...adminOnly, approvePharmacy);
router.patch('/pharmacies/:id/suspend', ...adminOnly, suspendPharmacy);

// Protected test endpoint for admin role verification
router.get('/protected', ...adminOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Admin protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
