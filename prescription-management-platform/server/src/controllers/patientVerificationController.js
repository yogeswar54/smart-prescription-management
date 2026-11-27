const mongoose = require('mongoose');
const Prescription = require('../models/Prescription');
const PrescriptionVerification = require('../models/PrescriptionVerification');

/**
 * GET /api/v1/patient/prescriptions/:id/verification
 * Retrieves or initializes the verification review record for a prescription.
 * Strict ownership check: Only the owning patient can view or review.
 */
async function getVerificationDetails(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const prescription = await Prescription.findById(id).lean();

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription document not found.',
      });
    }

    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not have permission to verify this prescription.',
      });
    }

    // Find existing verification or initialize from Phase 5 extraction
    let verification = await PrescriptionVerification.findOne({
      prescription: id,
      patient: patientId,
    });

    if (!verification) {
      // Build initial medicine reviews from extracted medicines
      const initialMedicineReviews = (prescription.extractedMedicines || []).map((med, idx) => ({
        medicineIndex: idx,
        medicineName: {
          status: med.medicineName?.status === 'UNCLEAR' ? 'UNCLEAR' : 'UNREVIEWED',
          originalValue: med.medicineName?.value || '',
          correctedValue: null,
          reason: med.medicineName?.reason || null,
          reviewedAt: null,
        },
        strength: {
          status: med.strength?.status === 'NOT_FOUND' ? 'NOT_FOUND' : 'UNREVIEWED',
          originalValue: med.strength?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        dosage: {
          status: med.dosage?.status === 'NOT_FOUND' ? 'NOT_FOUND' : 'UNREVIEWED',
          originalValue: med.dosage?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        frequency: {
          status: med.frequency?.status === 'NOT_FOUND' ? 'NOT_FOUND' : 'UNREVIEWED',
          originalValue: med.frequency?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        duration: {
          status: med.duration?.status === 'NOT_FOUND' ? 'NOT_FOUND' : 'UNREVIEWED',
          originalValue: med.duration?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        route: {
          status: 'UNREVIEWED',
          originalValue: med.route?.value || 'Oral',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        timing: {
          status: med.timing?.status === 'NOT_FOUND' ? 'NOT_FOUND' : 'UNREVIEWED',
          originalValue: med.timing?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        instructions: {
          status: 'UNREVIEWED',
          originalValue: med.instructions?.value || '',
          correctedValue: null,
          reason: null,
          reviewedAt: null,
        },
        overallMedicineStatus: med.needsReview ? 'REQUIRES_DOCTOR_CLARIFICATION' : 'UNREVIEWED',
      }));

      const details = prescription.extractedPrescriptionDetails || {};
      const initialReviewedFields = {
        doctorName: {
          status: details.doctorName?.value ? 'UNREVIEWED' : 'NOT_FOUND',
          originalValue: details.doctorName?.value || '',
          correctedValue: null,
        },
        clinicOrHospital: {
          status: details.clinicOrHospital?.value ? 'UNREVIEWED' : 'NOT_FOUND',
          originalValue: details.clinicOrHospital?.value || '',
          correctedValue: null,
        },
        prescriptionDate: {
          status: details.prescriptionDate?.value ? 'UNREVIEWED' : 'NOT_FOUND',
          originalValue: details.prescriptionDate?.value || '',
          correctedValue: null,
        },
        patientName: {
          status: details.patientName?.value ? 'UNREVIEWED' : 'NOT_FOUND',
          originalValue: details.patientName?.value || '',
          correctedValue: null,
        },
        generalInstructions: {
          status: details.generalInstructions?.value ? 'UNREVIEWED' : 'NOT_FOUND',
          originalValue: details.generalInstructions?.value || '',
          correctedValue: null,
        },
      };

      verification = new PrescriptionVerification({
        prescription: id,
        patient: patientId,
        verificationStatus: 'NOT_STARTED',
        reviewedFields: initialReviewedFields,
        medicineReviews: initialMedicineReviews,
        unresolvedFieldsCount: 0,
      });

      await verification.save();
    }

    return res.status(200).json({
      success: true,
      data: {
        verification,
        originalExtraction: {
          details: prescription.extractedPrescriptionDetails || {},
          medicines: prescription.extractedMedicines || [],
          ocrResult: prescription.ocrResult || {},
        },
        prescription: {
          id: prescription._id,
          title: prescription.title,
          originalFileName: prescription.originalFileName,
          mimeType: prescription.mimeType,
          fileSizeFormatted: prescription.fileSizeFormatted,
          createdAt: prescription.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/prescriptions/:id/verification/fields
 * Updates review statuses or patient corrections for specific fields.
 * Preserves original Phase 5 extraction separately for clinical audit trail.
 */
async function updateFieldVerification(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;
    const { medicineReviews, reviewedFields, patientNotes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const verification = await PrescriptionVerification.findOne({
      prescription: id,
      patient: patientId,
    });

    if (!verification) {
      return res.status(404).json({
        success: false,
        message: 'Verification record not found. Please initialize verification first.',
      });
    }

    if (patientNotes !== undefined) {
      verification.patientNotes = patientNotes;
    }

    if (reviewedFields && typeof reviewedFields === 'object') {
      for (const [key, fieldReview] of Object.entries(reviewedFields)) {
        if (verification.reviewedFields[key]) {
          verification.reviewedFields[key] = {
            ...verification.reviewedFields[key],
            status: fieldReview.status || verification.reviewedFields[key].status,
            correctedValue: fieldReview.correctedValue ?? verification.reviewedFields[key].correctedValue,
            reason: fieldReview.reason ?? verification.reviewedFields[key].reason,
            reviewedAt: new Date(),
          };
        }
      }
    }

    if (Array.isArray(medicineReviews)) {
      verification.medicineReviews = medicineReviews.map((med, idx) => ({
        ...med,
        medicineIndex: idx,
        reviewedAt: new Date(),
      }));
    }

    verification.verificationStatus = 'IN_PROGRESS';
    verification.lastUpdatedAt = new Date();
    await verification.save();

    await Prescription.findByIdAndUpdate(id, {
      verificationStatus: 'IN_PROGRESS',
    });

    return res.status(200).json({
      success: true,
      message: 'Verification updates saved successfully.',
      data: { verification },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/prescriptions/:id/verification/submit
 * Submits the patient verification.
 * Safety check: If critical fields remain unclear or unresolved, status is marked
 * NEEDS_CLARIFICATION rather than falsely marking the complete prescription as verified.
 */
async function submitVerification(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;
    const { patientNotes, medicineReviews, reviewedFields } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const verification = await PrescriptionVerification.findOne({
      prescription: id,
      patient: patientId,
    });

    if (!verification) {
      return res.status(404).json({
        success: false,
        message: 'Verification record not found.',
      });
    }

    if (patientNotes !== undefined) {
      verification.patientNotes = patientNotes;
    }

    if (Array.isArray(medicineReviews)) {
      verification.medicineReviews = medicineReviews.map((med, idx) => ({
        ...med,
        medicineIndex: idx,
        reviewedAt: new Date(),
      }));
    }

    if (reviewedFields && typeof reviewedFields === 'object') {
      for (const [key, fieldReview] of Object.entries(reviewedFields)) {
        if (verification.reviewedFields[key]) {
          verification.reviewedFields[key] = {
            ...verification.reviewedFields[key],
            status: fieldReview.status || verification.reviewedFields[key].status,
            correctedValue: fieldReview.correctedValue ?? verification.reviewedFields[key].correctedValue,
            reason: fieldReview.reason ?? verification.reviewedFields[key].reason,
            reviewedAt: new Date(),
          };
        }
      }
    }

    // Safety Audit: Calculate unresolved fields
    const unresolvedReasons = [];
    let unresolvedCount = 0;

    for (const [idx, med] of verification.medicineReviews.entries()) {
      const nameStatus = med.medicineName?.status;
      const strengthStatus = med.strength?.status;
      const dosageStatus = med.dosage?.status;

      const medName =
        med.medicineName?.correctedValue ||
        med.medicineName?.originalValue ||
        `Medicine #${idx + 1}`;

      if (nameStatus === 'UNCLEAR' || nameStatus === 'REQUIRES_DOCTOR_CLARIFICATION') {
        unresolvedCount++;
        unresolvedReasons.push(`'${medName}' name is unclear and requires doctor clarification.`);
      }

      if (strengthStatus === 'UNCLEAR' || strengthStatus === 'REQUIRES_DOCTOR_CLARIFICATION') {
        unresolvedCount++;
        unresolvedReasons.push(`Strength for '${medName}' requires doctor clarification.`);
      }

      if (dosageStatus === 'UNCLEAR' || dosageStatus === 'REQUIRES_DOCTOR_CLARIFICATION') {
        unresolvedCount++;
        unresolvedReasons.push(`Dosage quantity for '${medName}' is ambiguous.`);
      }

      if (med.overallMedicineStatus === 'REQUIRES_DOCTOR_CLARIFICATION') {
        unresolvedReasons.push(`'${medName}' has instructions requiring physician clarification.`);
      }
    }

    verification.unresolvedFieldsCount = unresolvedCount;
    verification.unresolvedReasons = unresolvedReasons;
    verification.submittedAt = new Date();
    verification.lastUpdatedAt = new Date();
    verification.version = (verification.version || 1) + 1;

    // Determine final verification status
    if (unresolvedReasons.length > 0) {
      verification.verificationStatus = 'NEEDS_CLARIFICATION';
    } else if (verification.medicineReviews.length > 0) {
      verification.verificationStatus = 'VERIFIED_BY_PATIENT';
    } else {
      verification.verificationStatus = 'REQUIRES_REVIEW';
    }

    await verification.save();

    await Prescription.findByIdAndUpdate(id, {
      verificationStatus: verification.verificationStatus,
    });

    return res.status(200).json({
      success: true,
      message:
        verification.verificationStatus === 'VERIFIED_BY_PATIENT'
                      ? 'Prescription verified by patient successfully.'
          : 'Prescription review submitted with items requiring doctor clarification.',
      data: {
        verificationId: verification._id,
        verificationStatus: verification.verificationStatus,
        version: verification.version,
        unresolvedFieldsCount: verification.unresolvedFieldsCount,
        unresolvedReasons: verification.unresolvedReasons,
        submittedAt: verification.submittedAt,
        medicineCount: verification.medicineReviews.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions/:id/verification/status
 * Returns lightweight verification metrics and review progress.
 */
async function getVerificationStatus(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const verification = await PrescriptionVerification.findOne({
      prescription: id,
      patient: patientId,
    }).lean();

    if (!verification) {
      return res.status(200).json({
        success: true,
        data: {
          verificationStatus: 'NOT_STARTED',
          totalMedicines: 0,
          reviewedMedicines: 0,
          confirmedCount: 0,
          correctedCount: 0,
          unresolvedCount: 0,
        },
      });
    }

    let confirmedCount = 0;
    let correctedCount = 0;
    let reviewedCount = 0;

    for (const med of verification.medicineReviews || []) {
      if (med.overallMedicineStatus && med.overallMedicineStatus !== 'UNREVIEWED') {
        reviewedCount++;
      }
      if (med.medicineName?.status === 'CONFIRMED') confirmedCount++;
      if (med.medicineName?.status === 'CORRECTED') correctedCount++;
    }

    return res.status(200).json({
      success: true,
      data: {
        verificationStatus: verification.verificationStatus,
        version: verification.version,
        totalMedicines: verification.medicineReviews?.length || 0,
        reviewedMedicines: reviewedCount,
        confirmedCount,
        correctedCount,
        unresolvedCount: verification.unresolvedFieldsCount || 0,
        unresolvedReasons: verification.unresolvedReasons || [],
        submittedAt: verification.submittedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getVerificationDetails,
  updateFieldVerification,
  submitVerification,
  getVerificationStatus,
};
