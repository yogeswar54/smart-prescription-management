const mongoose = require('mongoose');
const { z } = require('zod');
const { User } = require('../models/User');
const { DoctorProfile } = require('../models/DoctorProfile');
const { DoctorAvailability } = require('../models/DoctorAvailability');
const { Consultation } = require('../models/Consultation');
const Prescription = require('../models/Prescription');
const InAppNotification = require('../models/InAppNotification');
const { validateFileSecurity, generateStorageKey } = require('../utils/fileSecurity');
const {
  uploadFile: uploadPrivateFile,
  getFileStream,
} = require('../services/storageService');

/**
 * Phase 10 — Doctor Controller
 *
 * Security & Healthcare Principles:
 * - Every route requires authenticated, ACTIVE, APPROVED DOCTOR.
 * - Doctors can ONLY access consultations assigned to them and patients who have
 *   authorized consultations with them.
 * - Doctor-issued prescriptions preserve provenance (sourceType: 'DOCTOR_ISSUED',
 *   issuedByDoctor, consultation) and integrate with Phase 5/6/7 pipelines.
 */

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().regex(/^\+?[1-9]\d{6,14}$/).optional(),
  qualification: z.string().trim().min(2).max(150).optional(),
  specialization: z.string().trim().min(2).max(150).optional(),
  yearsOfExperience: z.coerce.number().min(0).max(70).optional(),
  hospitalName: z.string().trim().min(2).max(200).optional(),
  hospitalAddress: z.string().trim().min(5).max(300).optional(),
  supportedConsultationModes: z.array(z.enum(['CHAT', 'IN_PERSON'])).min(1).optional(),
});

const availabilitySchema = z.object({
  timezone: z.string().trim().min(2).optional().default('Asia/Kolkata'),
  isAcceptingConsultations: z.boolean().optional().default(true),
  weeklySlots: z
    .array(
      z.object({
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        slotDurationMinutes: z.number().min(10).max(120).optional().default(30),
      })
    )
    .optional()
    .default([]),
  blockedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().default([]),
});

const doctorMedicineSchema = z.object({
  medicineName: z.string().trim().min(1, 'Medicine name is required'),
  strength: z.string().trim().optional().default(''),
  dosage: z.string().trim().min(1, 'Dosage is required'),
  frequency: z.string().trim().min(1, 'Frequency is required'),
  duration: z.string().trim().optional().default(''),
  route: z.string().trim().optional().default('Oral'),
  timing: z.string().trim().optional().default(''),
  instructions: z.string().trim().optional().default(''),
});

/**
 * Helper: ensure the authenticated doctor has an APPROVED DoctorProfile.
 */
async function ensureApprovedDoctor(doctorId) {
  const profile = await DoctorProfile.findOne({ user: doctorId }).lean();
  if (!profile || profile.approvalStatus !== 'APPROVED') {
    throw {
      status: 403,
      message: 'Doctor account is not approved for clinical consultation features.',
    };
  }
  return profile;
}

/**
 * GET /api/v1/doctor/dashboard
 */
async function getDoctorDashboard(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const [consultations, issuedPrescriptionsCount] = await Promise.all([
      Consultation.find({ doctor: doctorId })
        .populate('patient', 'name email preferredLanguage')
        .sort({ createdAt: -1 })
        .lean(),
      Prescription.countDocuments({ issuedByDoctor: doctorId }),
    ]);

    const pendingRequests = consultations.filter((c) => c.status === 'REQUESTED').length;
    const acceptedConsultations = consultations.filter((c) =>
      ['ACCEPTED', 'IN_PROGRESS'].includes(c.status)
    ).length;
    const completedConsultations = consultations.filter((c) => c.status === 'COMPLETED').length;
    const uniquePatients = new Set(
      consultations
        .filter((c) => ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(c.status))
        .map((c) => c.patient?._id?.toString() || c.patient?.toString())
    ).size;

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalConsultations: consultations.length,
          pendingRequests,
          acceptedConsultations,
          completedConsultations,
          totalPatientsConsulted: uniquePatients,
          issuedPrescriptions: issuedPrescriptionsCount,
        },
        recentConsultations: consultations.slice(0, 6),
      },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/profile
 */
async function getDoctorProfile(req, res, next) {
  try {
    const doctorId = req.user.sub;
    const [user, profile] = await Promise.all([
      User.findById(doctorId).lean(),
      DoctorProfile.findOne({ user: doctorId }).lean(),
    ]);

    if (!user || !profile) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found.' });
    }

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          accountStatus: user.accountStatus,
        },
        profile,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/doctor/profile
 */
async function updateDoctorProfile(req, res, next) {
  try {
    const doctorId = req.user.sub;
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid profile update.',
      });
    }

    const { name, phone, ...profileUpdates } = parsed.data;
    if (name || phone) {
      await User.findByIdAndUpdate(doctorId, {
        ...(name ? { name } : {}),
        ...(phone ? { phone } : {}),
      });
    }

    const profile = await DoctorProfile.findOneAndUpdate(
      { user: doctorId },
      {
        $set: profileUpdates,
        $push: {
          auditLog: {
            action: 'PROFILE_UPDATED',
            performedBy: doctorId,
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Doctor profile updated.',
      data: { profile },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/doctor/availability
 */
async function getAvailability(req, res, next) {
  try {
    const doctorId = req.user.sub;
    let availability = await DoctorAvailability.findOne({ doctor: doctorId }).lean();
    if (!availability) {
      availability = await DoctorAvailability.create({ doctor: doctorId });
    }
    return res.status(200).json({ success: true, data: { availability } });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/doctor/availability
 */
async function updateAvailability(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const parsed = availabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid availability configuration.',
      });
    }

    for (const slot of parsed.data.weeklySlots) {
      if (slot.endTime <= slot.startTime) {
        return res.status(400).json({
          success: false,
          message: 'Slot end time must be after start time.',
        });
      }
    }

    const availability = await DoctorAvailability.findOneAndUpdate(
      { doctor: doctorId },
      { $set: parsed.data },
      { new: true, upsert: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Availability updated successfully.',
      data: { availability },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/consultations
 */
async function getDoctorConsultations(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const filter = { doctor: doctorId };
    if (req.query.status) filter.status = req.query.status;

    const consultations = await Consultation.find(filter)
      .populate('patient', 'name email phone preferredLanguage')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: { consultations },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/consultations/:id
 */
async function getDoctorConsultationById(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid consultation ID.' });
    }

    const consultation = await Consultation.findById(id)
      .populate('patient', 'name email phone preferredLanguage')
      .lean();

    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.doctor.toString() !== doctorId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    // Only share patient prescriptions explicitly authorized by patient consent
    let authorizedPrescriptions = [];
    if (
      consultation.consentToSharePrescriptions &&
      Array.isArray(consultation.authorizedPrescriptionIds) &&
      consultation.authorizedPrescriptionIds.length > 0
    ) {
      authorizedPrescriptions = await Prescription.find({
        _id: { $in: consultation.authorizedPrescriptionIds },
        patient: consultation.patient._id || consultation.patient,
      })
        .select('title doctorName prescriptionDate extractedMedicines verificationStatus sourceType')
        .lean();
    }

    return res.status(200).json({
      success: true,
      data: {
        consultation,
        authorizedPrescriptions,
      },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/consultations/:id/documents/:docId
 * Securely streams a supporting document attached to the doctor's consultation.
 */
async function getConsultationDocument(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const consultation = await Consultation.findById(req.params.id).lean();
    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.doctor.toString() !== doctorId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    const doc = (consultation.supportingDocuments || []).find(
      (d) => d._id.toString() === req.params.docId
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Document not found.' });
    }

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.originalFileName)}"`);

    const stream = await getFileStream(doc.storageKey);
    stream.pipe(res);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * PATCH /api/v1/doctor/consultations/:id/status
 */
async function updateConsultationStatus(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const { status, rejectionReason } = req.body;
    const allowed = ['ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid consultation status.' });
    }

    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.doctor.toString() !== doctorId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    if (status === 'REJECTED') {
      if (!rejectionReason || !rejectionReason.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a reason for rejecting this consultation.',
        });
      }
      consultation.rejectionReason = rejectionReason.trim();
    }

    consultation.status = status;
    if (status === 'ACCEPTED') consultation.acceptedAt = new Date();
    if (status === 'COMPLETED') consultation.completedAt = new Date();
    await consultation.save();

    // Notify patient
    await InAppNotification.create({
      patient: consultation.patient,
      title: 'Consultation Update',
      message: `Your consultation request status is now ${status}.`,
      type: 'SYSTEM',
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: `Consultation marked as ${status}.`,
      data: { consultation },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * POST /api/v1/doctor/consultations/:id/notes
 */
async function addConsultationNote(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const noteText = typeof req.body?.noteText === 'string' ? req.body.noteText.trim() : '';
    if (!noteText) {
      return res.status(400).json({ success: false, message: 'Note text is required.' });
    }

    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.doctor.toString() !== doctorId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    consultation.doctorNotes.push({ author: doctorId, noteText, createdAt: new Date() });
    await consultation.save();

    return res.status(201).json({
      success: true,
      message: 'Consultation note added.',
      data: { consultation },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/patients
 * Returns only patients who have an accepted/in-progress/completed consultation with this doctor.
 */
async function getDoctorPatients(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const consultations = await Consultation.find({
      doctor: doctorId,
      status: { $in: ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] },
    })
      .populate('patient', 'name email phone preferredLanguage')
      .sort({ updatedAt: -1 })
      .lean();

    const patientMap = new Map();
    for (const c of consultations) {
      const p = c.patient;
      if (!p || !p._id) continue;
      const pid = p._id.toString();
      if (!patientMap.has(pid)) {
        patientMap.set(pid, {
          id: pid,
          name: p.name,
          email: p.email,
          phone: p.phone,
          preferredLanguage: p.preferredLanguage,
          lastConsultationId: c._id,
          lastConsultationStatus: c.status,
          lastConsultationDate: c.updatedAt,
          totalConsultations: 1,
        });
      } else {
        patientMap.get(pid).totalConsultations += 1;
      }
    }

    return res.status(200).json({
      success: true,
      data: { patients: Array.from(patientMap.values()) },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * POST /api/v1/doctor/prescriptions
 * Issues a structured doctor prescription and/or uploads a signed prescription document
 * for an authorized consultation belonging to this doctor.
 */
async function createDoctorPrescription(req, res, next) {
  try {
    const doctorId = req.user.sub;
    const doctorProfile = await ensureApprovedDoctor(doctorId);
    const doctorUser = await User.findById(doctorId).lean();

    const { consultationId, title, notes } = req.body;
    if (!consultationId || !mongoose.Types.ObjectId.isValid(consultationId)) {
      return res.status(400).json({ success: false, message: 'Valid consultationId is required.' });
    }

    const consultation = await Consultation.findById(consultationId);
    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.doctor.toString() !== doctorId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: you can only issue prescriptions for your own consultations.',
      });
    }
    if (!['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(consultation.status)) {
      return res.status(400).json({
        success: false,
        message: 'Accept the consultation before issuing a prescription.',
      });
    }

    // Parse medicines array (JSON string if multipart, or array if JSON)
    let rawMedicines = req.body.medicines || [];
    if (typeof rawMedicines === 'string') {
      try {
        rawMedicines = JSON.parse(rawMedicines);
      } catch {
        return res.status(400).json({ success: false, message: 'Invalid medicines payload.' });
      }
    }

    if ((!Array.isArray(rawMedicines) || rawMedicines.length === 0) && !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one medicine or upload a signed prescription document.',
      });
    }

    const validatedMedicines = [];
    for (const m of rawMedicines) {
      const parsedMed = doctorMedicineSchema.safeParse(m);
      if (!parsedMed.success) {
        return res.status(400).json({
          success: false,
          message: parsedMed.error.issues[0]?.message || 'Invalid medicine entry.',
        });
      }
      validatedMedicines.push(parsedMed.data);
    }

    // Optional uploaded signed prescription document
    let fileMeta = {
      originalFileName: '',
      storedFileName: '',
      storageKey: '',
      storageProvider: 'none',
      mimeType: '',
      fileSize: 0,
      fileExtension: '',
      fileStorageReference: '',
    };

    if (req.file) {
      const sec = validateFileSecurity(req.file);
      if (!sec.valid) {
        return res.status(400).json({ success: false, message: sec.error || 'Invalid prescription document.' });
      }
      const storageKey = generateStorageKey(consultation.patient.toString(), sec.extension);
      const stored = await uploadPrivateFile(req.file.buffer, storageKey, sec.mimeType);
      fileMeta = {
        originalFileName: req.file.originalname,
        storedFileName: stored.storageKey,
        storageKey: stored.storageKey,
        storageProvider: stored.provider,
        mimeType: sec.mimeType,
        fileSize: req.file.size,
        fileExtension: sec.extension,
        fileStorageReference: stored.fileStorageReference || stored.storageKey,
      };
    }

    // Map structured doctor-entered medicines into Phase 5 extractedMedicines shape
    // so the existing Phase 6 explanation/review & Phase 7 scheduling pipelines work seamlessly
    const extractedMedicines = validatedMedicines.map((m, idx) => ({
      index: idx,
      medicineName: { value: m.medicineName, status: 'EXTRACTED', confidence: 1.0 },
      strength: { value: m.strength, status: m.strength ? 'EXTRACTED' : 'NOT_FOUND', confidence: 1.0 },
      dosage: { value: m.dosage, status: 'EXTRACTED', confidence: 1.0 },
      frequency: { value: m.frequency, status: 'EXTRACTED', confidence: 1.0 },
      duration: { value: m.duration, status: m.duration ? 'EXTRACTED' : 'NOT_FOUND', confidence: 1.0 },
      route: { value: m.route || 'Oral', status: 'EXTRACTED', confidence: 1.0 },
      timing: { value: m.timing, status: m.timing ? 'EXTRACTED' : 'NOT_FOUND', confidence: 1.0 },
      instructions: { value: m.instructions, status: m.instructions ? 'EXTRACTED' : 'NOT_FOUND', confidence: 1.0 },
      needsReview: false,
    }));

    const prescription = await Prescription.create({
      patient: consultation.patient,
      title: title?.trim() || `Prescription by Dr. ${doctorUser?.name || 'Doctor'}`,
      doctorName: `Dr. ${doctorUser?.name || ''}`.trim(),
      clinicOrHospital: doctorProfile.hospitalName,
      prescriptionDate: new Date(),
      notes: notes?.trim() || '',
      sourceType: 'DOCTOR_ISSUED',
      issuedByDoctor: doctorId,
      consultation: consultation._id,
      doctorApprovalStatus: 'DOCTOR_ISSUED',
      ...fileMeta,
      uploadStatus: 'UPLOADED',
      processingStatus: validatedMedicines.length > 0 ? 'EXTRACTION_COMPLETED' : 'NOT_STARTED',
      verificationStatus: 'NOT_STARTED',
      extractedPrescriptionDetails: {
        doctorName: { value: `Dr. ${doctorUser?.name || ''}`.trim(), status: 'EXTRACTED', confidence: 1.0 },
        clinicOrHospital: { value: doctorProfile.hospitalName, status: 'EXTRACTED', confidence: 1.0 },
        prescriptionDate: { value: new Date().toISOString().split('T')[0], status: 'EXTRACTED', confidence: 1.0 },
        generalInstructions: { value: notes?.trim() || '', status: notes ? 'EXTRACTED' : 'NOT_FOUND', confidence: 1.0 },
      },
      extractedMedicines,
      medicineCount: validatedMedicines.length,
      medications: validatedMedicines.map((m) => ({
        medicineName: m.medicineName,
        dosage: `${m.strength ? m.strength + ' - ' : ''}${m.dosage}`.trim(),
        frequency: m.frequency,
        duration: m.duration,
        instructions: m.instructions,
        timing: m.timing ? [m.timing] : [],
      })),
    });

    await InAppNotification.create({
      patient: consultation.patient,
      title: 'New Doctor Prescription',
      message: `Dr. ${doctorUser?.name || 'Your doctor'} has issued a new prescription for your consultation.`,
      type: 'SYSTEM',
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: 'Prescription issued and linked to patient record.',
      data: { prescription },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/prescriptions
 */
async function getDoctorPrescriptions(req, res, next) {
  try {
    const doctorId = req.user.sub;
    await ensureApprovedDoctor(doctorId);

    const prescriptions = await Prescription.find({ issuedByDoctor: doctorId })
      .populate('patient', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: { prescriptions },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
}

/**
 * GET /api/v1/doctor/notifications
 */
async function getDoctorNotifications(req, res, next) {
  try {
    const doctorId = req.user.sub;
    const notifications = await InAppNotification.find({ patient: doctorId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      data: { notifications },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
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
};
