const express = require('express');
const { authenticateUser, authorizeRoles, checkAccountStatus } = require('../middleware/auth');
const {
  approvePharmacy,
  suspendPharmacy,
  listPharmacies,
  getAdminDashboard,
  listDoctors,
  getDoctorById,
  getDoctorDocument,
  approveDoctor,
  rejectDoctor,
  suspendDoctor,
} = require('../controllers/adminController');
const {
  listAllOrders,
  getOrderById,
} = require('../controllers/adminOrderController');

const router = express.Router();

// All admin routes require: valid token + ADMIN role + ACTIVE status
const adminOnly = [authenticateUser, authorizeRoles('ADMIN'), checkAccountStatus];

// GET /api/v1/admin/dashboard
router.get('/dashboard', ...adminOnly, getAdminDashboard);

// Pharmacy management endpoints
router.get('/pharmacies', ...adminOnly, listPharmacies);
router.patch('/pharmacies/:id/approve', ...adminOnly, approvePharmacy);
router.patch('/pharmacies/:id/suspend', ...adminOnly, suspendPharmacy);

// Phase 10 Doctor verification & management endpoints
router.get('/doctors', ...adminOnly, listDoctors);
router.get('/doctors/:id', ...adminOnly, getDoctorById);
router.get('/doctors/:id/documents/:docId', ...adminOnly, getDoctorDocument);
router.patch('/doctors/:id/approve', ...adminOnly, approveDoctor);
router.patch('/doctors/:id/reject', ...adminOnly, rejectDoctor);
router.patch('/doctors/:id/suspend', ...adminOnly, suspendDoctor);

// Phase 11 Order monitoring endpoints
router.get('/orders', ...adminOnly, listAllOrders);
router.get('/orders/:id', ...adminOnly, getOrderById);

// Protected test endpoint for admin role verification
router.get('/protected', ...adminOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Admin protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
