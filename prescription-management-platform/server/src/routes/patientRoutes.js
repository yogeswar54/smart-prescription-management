const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  authenticateUser,
  authorizeRoles,
  checkAccountStatus,
} = require('../middleware/auth');
const { prescriptionUploadMiddleware } = require('../middleware/upload');
const { getPatientDashboard } = require('../controllers/patientController');
const {
  uploadPrescription,
  getMyPrescriptions,
  getPrescriptionById,
  getPrescriptionFile,
  deletePrescription,
  analyzePrescription,
  getPrescriptionAnalysis,
} = require('../controllers/patientPrescriptionController');
const {
  getVerificationDetails,
  updateFieldVerification,
  submitVerification,
  getVerificationStatus,
} = require('../controllers/patientVerificationController');
const {
  generateExplanation,
  getExplanation,
} = require('../controllers/patientExplanationController');

const router = express.Router();

// Role-based security guard: Authenticated, ACTIVE PATIENT only
const patientOnly = [
  authenticateUser,
  authorizeRoles('PATIENT'),
  checkAccountStatus,
];

// Rate limit upload requests: 30 uploads per 15 minutes per IP
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: 'Too many upload attempts. Please try again after 15 minutes.',
  },
});

// Dashboard summary endpoint
router.get('/dashboard', ...patientOnly, getPatientDashboard);

// Prescription Document APIs (Phase 4)
router.post(
  '/prescriptions',
  ...patientOnly,
  uploadLimiter,
  prescriptionUploadMiddleware,
  uploadPrescription
);

router.get('/prescriptions', ...patientOnly, getMyPrescriptions);
router.get('/prescriptions/:id', ...patientOnly, getPrescriptionById);
router.get('/prescriptions/:id/file', ...patientOnly, getPrescriptionFile);
router.delete('/prescriptions/:id', ...patientOnly, deletePrescription);

// Phase 5 AI/OCR Prescription Intelligence Endpoints
router.post('/prescriptions/:id/analyze', ...patientOnly, analyzePrescription);
router.get('/prescriptions/:id/analysis', ...patientOnly, getPrescriptionAnalysis);

// Phase 6 Patient Prescription Verification Endpoints
router.get('/prescriptions/:id/verification', ...patientOnly, getVerificationDetails);
router.patch('/prescriptions/:id/verification/fields', ...patientOnly, updateFieldVerification);
router.post('/prescriptions/:id/verification/submit', ...patientOnly, submitVerification);
router.get('/prescriptions/:id/verification/status', ...patientOnly, getVerificationStatus);

// Phase 6 Multilingual Patient-Friendly Explanation Endpoints
router.post('/prescriptions/:id/explanations', ...patientOnly, generateExplanation);
router.get('/prescriptions/:id/explanations', ...patientOnly, getExplanation);

// RBAC test endpoint
router.get('/protected', ...patientOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Patient protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
