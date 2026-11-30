const express = require('express');
const {
  registerPatient,
  registerPharmacy,
  registerDoctor,
  login,
  refreshToken,
  logout,
  getMe,
  changePassword,
} = require('../controllers/authController');
const { authenticateUser } = require('../middleware/auth');
const { multiDocumentUploadMiddleware } = require('../middleware/upload');

const router = express.Router();

// Public routes — no token needed
router.post('/register/patient', registerPatient);
router.post('/register/pharmacy', registerPharmacy);
router.post('/register/doctor', multiDocumentUploadMiddleware('documents'), registerDoctor);
router.post('/login', login);
router.post('/refresh', refreshToken);
router.post('/logout', logout);

// Protected routes — valid access token required
router.get('/me', authenticateUser, getMe);
router.post('/change-password', authenticateUser, changePassword);

module.exports = router;
