const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  authenticateUser,
  authorizeRoles,
  checkAccountStatus,
} = require('../middleware/auth');
const { prescriptionUploadMiddleware, multiDocumentUploadMiddleware } = require('../middleware/upload');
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
const {
  generateSchedules,
  getMySchedules,
  getScheduleById,
  updateSchedule,
  confirmSchedule,
  pauseSchedule,
  resumeSchedule,
  cancelSchedule,
  getTodaysReminders,
  getNotifications,
  markNotificationRead,
} = require('../controllers/medicationScheduleController');
const {
  getAdherenceList,
  getAdherenceSummary,
  getAdherenceHistory,
  getAdherenceById,
  markTaken,
  markSkipped,
} = require('../controllers/adherenceController');
const {
  getGuardian,
  createOrSetGuardian,
  updateGuardian,
  updateGuardianConsent,
  removeGuardian,
  getGuardianNotifications,
} = require('../controllers/guardianController');
const {
  sendVoiceMessage,
  getConversations,
  getConversationById,
  deleteConversation,
} = require('../controllers/voiceAssistantController');
const {
  listApprovedDoctors,
  getApprovedDoctorById,
  createConsultationRequest,
  getPatientConsultations,
  getPatientConsultationById,
  cancelPatientConsultation,
} = require('../controllers/patientConsultationController');
const {
  listApprovedPharmacies,
  getPharmacyById,
} = require('../controllers/patientPharmacyController');
const {
  createOrder,
  getPatientOrders,
  getPatientOrderById,
  acceptQuotation,
  rejectQuotation,
  cancelOrder,
} = require('../controllers/patientOrderController');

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

// Phase 7 Medication Schedule Endpoints
router.post('/prescriptions/:id/medication-schedules/generate', ...patientOnly, generateSchedules);
router.get('/medication-schedules', ...patientOnly, getMySchedules);
router.get('/medication-schedules/:id', ...patientOnly, getScheduleById);
router.patch('/medication-schedules/:id', ...patientOnly, updateSchedule);
router.post('/medication-schedules/:id/confirm', ...patientOnly, confirmSchedule);
router.post('/medication-schedules/:id/pause', ...patientOnly, pauseSchedule);
router.post('/medication-schedules/:id/resume', ...patientOnly, resumeSchedule);
router.post('/medication-schedules/:id/cancel', ...patientOnly, cancelSchedule);

// Phase 7 Medication Reminder Endpoints
router.get('/medication-reminders/today', ...patientOnly, getTodaysReminders);

// Phase 7 In-App Notification Endpoints
router.get('/notifications', ...patientOnly, getNotifications);
router.patch('/notifications/:id/read', ...patientOnly, markNotificationRead);

// Phase 8 Medication Adherence Tracking Endpoints
router.get('/medication-adherence', ...patientOnly, getAdherenceList);
router.get('/medication-adherence/summary', ...patientOnly, getAdherenceSummary);
router.get('/medication-adherence/history', ...patientOnly, getAdherenceHistory);
router.get('/medication-adherence/:id', ...patientOnly, getAdherenceById);
router.post('/medication-reminders/:reminderId/mark-taken', ...patientOnly, markTaken);
router.post('/medication-reminders/:reminderId/mark-skipped', ...patientOnly, markSkipped);

// Phase 8 Guardian Management & Notification Endpoints
router.get('/guardian', ...patientOnly, getGuardian);
router.post('/guardian', ...patientOnly, createOrSetGuardian);
router.patch('/guardian', ...patientOnly, updateGuardian);
router.delete('/guardian', ...patientOnly, removeGuardian);
router.patch('/guardian/consent', ...patientOnly, updateGuardianConsent);
router.get('/guardian-notifications', ...patientOnly, getGuardianNotifications);

// Rate limit voice assistant requests: 60 messages per 15 minutes per IP
const voiceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: {
    success: false,
    message: 'Too many voice assistant requests. Please try again shortly.',
  },
});

// Phase 9 Multilingual Voice Assistant Endpoints
router.post('/voice-assistant/message', ...patientOnly, voiceLimiter, sendVoiceMessage);
router.get('/voice-assistant/conversations', ...patientOnly, getConversations);
router.get('/voice-assistant/conversations/:id', ...patientOnly, getConversationById);
router.delete('/voice-assistant/conversations/:id', ...patientOnly, deleteConversation);

// Phase 10 Patient Doctor Discovery & Consultation Endpoints
router.get('/doctors', ...patientOnly, listApprovedDoctors);
router.get('/doctors/:id', ...patientOnly, getApprovedDoctorById);
router.post('/consultations', ...patientOnly, multiDocumentUploadMiddleware('documents'), createConsultationRequest);
router.get('/consultations', ...patientOnly, getPatientConsultations);
router.get('/consultations/:id', ...patientOnly, getPatientConsultationById);
router.patch('/consultations/:id/cancel', ...patientOnly, cancelPatientConsultation);

// Phase 11 Patient Pharmacy Discovery & Medicine Ordering Endpoints
router.get('/pharmacies', ...patientOnly, listApprovedPharmacies);
router.get('/pharmacies/:id', ...patientOnly, getPharmacyById);
router.post('/orders', ...patientOnly, createOrder);
router.get('/orders', ...patientOnly, getPatientOrders);
router.get('/orders/:id', ...patientOnly, getPatientOrderById);
router.post('/orders/:id/accept-quotation', ...patientOnly, acceptQuotation);
router.post('/orders/:id/reject-quotation', ...patientOnly, rejectQuotation);
router.post('/orders/:id/cancel', ...patientOnly, cancelOrder);

// RBAC test endpoint
router.get('/protected', ...patientOnly, (req, res) => {
  res.json({
    success: true,
    message: 'Patient protected endpoint reached',
    data: { user: req.user },
  });
});

module.exports = router;
