const express = require('express');
const { authenticateUser, authorizeRoles, checkAccountStatus } = require('../middleware/auth');
const {
  getPharmacyDashboard,
  getPharmacyProfile,
  updatePharmacyProfile,
  getPharmacyNotifications,
  markPharmacyNotificationRead,
} = require('../controllers/pharmacyController');
const {
  addMedicine,
  getInventory,
  getMedicineById,
  updateMedicine,
  deactivateMedicine,
} = require('../controllers/pharmacyInventoryController');
const {
  getPharmacyOrders,
  getPharmacyOrderById,
  getOrderPrescriptionFile,
  reviewOrder,
  sendQuotation,
  updateOrderStatus,
  updateDelivery,
} = require('../controllers/pharmacyOrderController');

const router = express.Router();

// Pharmacy-only protected endpoints
// checkAccountStatus automatically blocks PENDING_APPROVAL, REJECTED, and SUSPENDED pharmacies
const pharmacyOnly = [
  authenticateUser,
  authorizeRoles('PHARMACY'),
  checkAccountStatus,
];

// Dashboard & Profile
router.get('/dashboard', ...pharmacyOnly, getPharmacyDashboard);
router.get('/profile', ...pharmacyOnly, getPharmacyProfile);
router.patch('/profile', ...pharmacyOnly, updatePharmacyProfile);

// Notifications
router.get('/notifications', ...pharmacyOnly, getPharmacyNotifications);
router.patch('/notifications/:id/read', ...pharmacyOnly, markPharmacyNotificationRead);

// Phase 11 Medicine Inventory
router.post('/inventory', ...pharmacyOnly, addMedicine);
router.get('/inventory', ...pharmacyOnly, getInventory);
router.get('/inventory/:id', ...pharmacyOnly, getMedicineById);
router.patch('/inventory/:id', ...pharmacyOnly, updateMedicine);
router.delete('/inventory/:id', ...pharmacyOnly, deactivateMedicine);

// Phase 11 Order & Delivery Management
router.get('/orders', ...pharmacyOnly, getPharmacyOrders);
router.get('/orders/:id', ...pharmacyOnly, getPharmacyOrderById);
router.get('/orders/:id/prescription-file', ...pharmacyOnly, getOrderPrescriptionFile);
router.patch('/orders/:id/review', ...pharmacyOnly, reviewOrder);
router.post('/orders/:id/quotation', ...pharmacyOnly, sendQuotation);
router.patch('/orders/:id/status', ...pharmacyOnly, updateOrderStatus);
router.patch('/orders/:id/delivery', ...pharmacyOnly, updateDelivery);

// Pharmacy-only protected test endpoint (for testing RBAC)
router.get('/protected', ...pharmacyOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Pharmacy protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
