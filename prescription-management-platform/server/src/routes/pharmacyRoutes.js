const express = require('express');
const { authenticateUser, authorizeRoles, checkAccountStatus } = require('../middleware/auth');
const { getPharmacyDashboard } = require('../controllers/pharmacyController');

const router = express.Router();

// Pharmacy-only protected endpoints
// checkAccountStatus automatically blocks PENDING_APPROVAL and SUSPENDED pharmacies
const pharmacyOnly = [
  authenticateUser,
  authorizeRoles('PHARMACY'),
  checkAccountStatus,
];

// GET /api/v1/pharmacy/dashboard
router.get('/dashboard', ...pharmacyOnly, getPharmacyDashboard);

// Pharmacy-only protected test endpoint (for testing RBAC)
router.get('/protected', ...pharmacyOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Pharmacy protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
