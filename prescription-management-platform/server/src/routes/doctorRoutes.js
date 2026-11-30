const express = require('express');
const {
  authenticateUser,
  authorizeRoles,
  checkAccountStatus,
} = require('../middleware/auth');
const { prescriptionUploadMiddleware } = require('../middleware/upload');
const {
  getDoctorDashboard,
  getDoctorProfile,
  updateDoctorProfile,
  getAvailability,
  updateAvailability,
  getDoctorConsultations,
  getDoctorConsultationById,
  getConsultationDocument,
  updateConsultationStatus,
  addConsultationNote,
  getDoctorPatients,
  createDoctorPrescription,
  getDoctorPrescriptions,
  getDoctorNotifications,
} = require('../controllers/doctorController');

const router = express.Router();

// All doctor routes require authenticated, ACTIVE/APPROVED DOCTOR role
const doctorOnly = [authenticateUser, authorizeRoles('DOCTOR'), checkAccountStatus];

router.get('/dashboard', ...doctorOnly, getDoctorDashboard);
router.get('/profile', ...doctorOnly, getDoctorProfile);
router.patch('/profile', ...doctorOnly, updateDoctorProfile);

router.get('/availability', ...doctorOnly, getAvailability);
router.put('/availability', ...doctorOnly, updateAvailability);

router.get('/consultations', ...doctorOnly, getDoctorConsultations);
router.get('/consultations/:id', ...doctorOnly, getDoctorConsultationById);
router.get('/consultations/:id/documents/:docId', ...doctorOnly, getConsultationDocument);
router.patch('/consultations/:id/status', ...doctorOnly, updateConsultationStatus);
router.post('/consultations/:id/notes', ...doctorOnly, addConsultationNote);

router.get('/patients', ...doctorOnly, getDoctorPatients);

router.post('/prescriptions', ...doctorOnly, prescriptionUploadMiddleware, createDoctorPrescription);
router.get('/prescriptions', ...doctorOnly, getDoctorPrescriptions);

router.get('/notifications', ...doctorOnly, getDoctorNotifications);

module.exports = router;
