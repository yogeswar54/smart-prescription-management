const mongoose = require('mongoose');
const { z } = require('zod');
const { User } = require('../models/User');
const { DoctorProfile } = require('../models/DoctorProfile');
const { DoctorAvailability } = require('../models/DoctorAvailability');
const { Consultation } = require('../models/Consultation');
const Prescription = require('../models/Prescription');
const InAppNotification = require('../models/InAppNotification');
const { validateFileSecurity, generateStorageKey } = require('../utils/fileSecurity');
const { uploadFile: uploadPrivateFile } = require('../services/storageService');

/**
 * Phase 10 — Patient Doctor Discovery & Consultation Controller
 */

const createConsultationSchema = z.object({
  doctorId: z.string({ required_error: 'Doctor ID is required' }),
  symptoms: z
    .string({ required_error: 'Please describe your symptoms or concern' })
    .trim()
    .min(5, 'Please provide at least 5 characters describing your concern')
    .max(2000),
  preferredLanguage: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml']).optional().default('en'),
  preferredMode: z.enum(['CHAT', 'IN_PERSON']).optional().default('IN_PERSON'),
  preferredDateTime: z.string().optional().nullable(),
  additionalNotes: z.string().trim().max(1000).optional().default(''),
  consentToSharePrescriptions: z.coerce.boolean().optional().default(false),
  authorizedPrescriptionIds: z.array(z.string()).optional().default([]),
});

/**
 * GET /api/v1/patient/doctors
 * Discover APPROVED, ACTIVE doctors with optional search by name & filter by specialization.
 */
async function listApprovedDoctors(req, res, next) {
  try {
    const { search = '', specialization = '' } = req.query;

    const approvedProfiles = await DoctorProfile.find({ approvalStatus: 'APPROVED' })
      .populate('user', 'name email accountStatus')
      .lean();

    const doctorIds = approvedProfiles
      .filter((p) => p.user && p.user.accountStatus === 'ACTIVE')
      .map((p) => p.user._id);

    const availabilities = await DoctorAvailability.find({
      doctor: { $in: doctorIds },
    }).lean();
    const availMap = new Map(availabilities.map((a) => [a.doctor.toString(), a]));

    let doctors = approvedProfiles
      .filter((p) => p.user && p.user.accountStatus === 'ACTIVE')
      .map((p) => ({
        id: p.user._id,
        name: p.user.name,
        qualification: p.qualification,
        specialization: p.specialization,
        yearsOfExperience: p.yearsOfExperience,
        hospitalName: p.hospitalName,
        hospitalAddress: p.hospitalAddress,
        supportedConsultationModes: p.supportedConsultationModes,
        availability: availMap.get(p.user._id.toString()) || null,
      }));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      doctors = doctors.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.hospitalName.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q)
      );
    }

    if (specialization.trim()) {
      const s = specialization.trim().toLowerCase();
      doctors = doctors.filter((d) => d.specialization.toLowerCase() === s);
    }

    const specializations = Array.from(
      new Set(approvedProfiles.map((p) => p.specialization).filter(Boolean))
    ).sort();

    return res.status(200).json({
      success: true,
      data: { doctors, specializations },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/doctors/:id
 */
async function getApprovedDoctorById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const [user, profile, availability] = await Promise.all([
      User.findById(id).lean(),
      DoctorProfile.findOne({ user: id, approvalStatus: 'APPROVED' }).lean(),
      DoctorAvailability.findOne({ doctor: id }).lean(),
    ]);

    if (!user || user.role !== 'DOCTOR' || user.accountStatus !== 'ACTIVE' || !profile) {
      return res.status(404).json({ success: false, message: 'Approved doctor not found.' });
    }

    return res.status(200).json({
      success: true,
      data: {
        doctor: {
          id: user._id,
          name: user.name,
          qualification: profile.qualification,
          specialization: profile.specialization,
          yearsOfExperience: profile.yearsOfExperience,
          hospitalName: profile.hospitalName,
          hospitalAddress: profile.hospitalAddress,
          supportedConsultationModes: profile.supportedConsultationModes,
          availability,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/consultations
 */
async function createConsultationRequest(req, res, next) {
  try {
    const patientId = req.user.sub;

    const rawBody = { ...req.body };
    if (typeof rawBody.authorizedPrescriptionIds === 'string') {
      try {
        rawBody.authorizedPrescriptionIds = JSON.parse(rawBody.authorizedPrescriptionIds);
      } catch {
        rawBody.authorizedPrescriptionIds = rawBody.authorizedPrescriptionIds
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    const parsed = createConsultationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid consultation request.',
      });
    }

    const {
      doctorId,
      symptoms,
      preferredLanguage,
      preferredMode,
      preferredDateTime,
      additionalNotes,
      consentToSharePrescriptions,
      authorizedPrescriptionIds,
    } = parsed.data;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const [doctorUser, doctorProfile] = await Promise.all([
      User.findById(doctorId).lean(),
      DoctorProfile.findOne({ user: doctorId, approvalStatus: 'APPROVED' }).lean(),
    ]);

    if (!doctorUser || doctorUser.accountStatus !== 'ACTIVE' || !doctorProfile) {
      return res.status(404).json({
        success: false,
        message: 'Selected doctor is not available or not approved.',
      });
    }

    if (!doctorProfile.supportedConsultationModes.includes(preferredMode)) {
      return res.status(400).json({
        success: false,
        message: `This doctor does not support ${preferredMode} consultations.`,
      });
    }

    let parsedDate = null;
    if (preferredDateTime) {
      parsedDate = new Date(preferredDateTime);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid preferredDateTime format.' });
      }
      // Prevent conflicting booking at the same timestamp for this doctor
      const conflict = await Consultation.findOne({
        doctor: doctorId,
        preferredDateTime: parsedDate,
        status: { $in: ['REQUESTED', 'ACCEPTED', 'IN_PROGRESS'] },
      }).lean();
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: 'This time slot already has an active consultation request. Please choose another time.',
        });
      }
    }

    // Verify patient owns any prescriptions they consented to share
    let verifiedShareIds = [];
    if (consentToSharePrescriptions && authorizedPrescriptionIds.length > 0) {
      const owned = await Prescription.find({
        _id: { $in: authorizedPrescriptionIds },
        patient: patientId,
      })
        .select('_id')
        .lean();
      verifiedShareIds = owned.map((p) => p._id);
    }

    // Store optional supporting documents securely
    const supportingDocuments = [];
    const files = Array.isArray(req.files) ? req.files : [];
    for (const file of files) {
      const sec = validateFileSecurity(file);
      if (!sec.valid) {
        return res.status(400).json({ success: false, message: sec.error || 'Invalid supporting document.' });
      }
      const key = generateStorageKey(`consultation-${patientId}`, sec.extension);
      const stored = await uploadPrivateFile(file.buffer, key, sec.mimeType);
      supportingDocuments.push({
        originalFileName: file.originalname,
        storageKey: stored.storageKey,
        storageProvider: stored.provider,
        mimeType: sec.mimeType,
        fileSize: file.size,
      });
    }

    const consultation = await Consultation.create({
      patient: patientId,
      doctor: doctorId,
      symptoms,
      preferredLanguage,
      preferredMode,
      preferredDateTime: parsedDate,
      additionalNotes,
      supportingDocuments,
      consentToSharePrescriptions: Boolean(consentToSharePrescriptions),
      authorizedPrescriptionIds: verifiedShareIds,
      status: 'REQUESTED',
    });

    await InAppNotification.create({
      patient: doctorId, // reused notification inbox for doctor
      title: 'New Consultation Request',
      message: 'A patient has submitted a new consultation request.',
      type: 'SYSTEM',
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: 'Consultation request submitted successfully.',
      data: { consultation },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/consultations
 */
async function getPatientConsultations(req, res, next) {
  try {
    const patientId = req.user.sub;
    const consultations = await Consultation.find({ patient: patientId })
      .populate('doctor', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const doctorIds = consultations.map((c) => c.doctor?._id).filter(Boolean);
    const profiles = await DoctorProfile.find({ user: { $in: doctorIds } })
      .select('user specialization qualification hospitalName')
      .lean();
    const profileMap = new Map(profiles.map((p) => [p.user.toString(), p]));

    const enriched = consultations.map((c) => ({
      ...c,
      doctorProfile: c.doctor?._id ? profileMap.get(c.doctor._id.toString()) || null : null,
    }));

    return res.status(200).json({
      success: true,
      data: { consultations: enriched },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/consultations/:id
 */
async function getPatientConsultationById(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid consultation ID.' });
    }

    const consultation = await Consultation.findById(id)
      .populate('doctor', 'name email')
      .lean();

    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.patient.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    return res.status(200).json({
      success: true,
      data: { consultation },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/consultations/:id/cancel
 */
async function cancelPatientConsultation(req, res, next) {
  try {
    const patientId = req.user.sub;
    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      return res.status(404).json({ success: false, message: 'Consultation not found.' });
    }
    if (consultation.patient.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }
    if (!['REQUESTED', 'ACCEPTED'].includes(consultation.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel consultation with status "${consultation.status}".`,
      });
    }

    consultation.status = 'CANCELLED';
    consultation.cancelledAt = new Date();
    await consultation.save();

    return res.status(200).json({
      success: true,
      message: 'Consultation request cancelled.',
      data: { consultation },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listApprovedDoctors,
  getApprovedDoctorById,
  createConsultationRequest,
  getPatientConsultations,
  getPatientConsultationById,
  cancelPatientConsultation,
};
