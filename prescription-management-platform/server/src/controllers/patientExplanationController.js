const mongoose = require('mongoose');
const Prescription = require('../models/Prescription');
const PrescriptionVerification = require('../models/PrescriptionVerification');
const PrescriptionExplanation = require('../models/PrescriptionExplanation');
const aiService = require('../services/aiService');

const SUPPORTED_LANGUAGES = ['en', 'te', 'hi', 'ta', 'kn', 'ml'];

/**
 * POST /api/v1/patient/prescriptions/:id/explanations
 * Generates patient-friendly explanations in the requested language.
 * Uses intelligent caching: If an explanation already exists for this verified version
 * and language, it is returned immediately without repeated AI calls.
 */
async function generateExplanation(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;
    const requestedLanguage = (req.body.language || req.user.preferredLanguage || 'en').toLowerCase();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    if (!SUPPORTED_LANGUAGES.includes(requestedLanguage)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported language '${requestedLanguage}'. Supported languages are: ${SUPPORTED_LANGUAGES.join(', ')}`,
      });
    }

    const prescription = await Prescription.findById(id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription document not found.',
      });
    }

    // Role ownership check
    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not have permission to generate explanations for this prescription.',
      });
    }

    // Retrieve verification record if available
    const verification = await PrescriptionVerification.findOne({
      prescription: id,
      patient: patientId,
    });

    const currentVersion = verification?.version || 1;

    // 1. Check cache: return saved explanation if already generated for this version & language
    const cachedExplanation = await PrescriptionExplanation.findOne({
      prescription: id,
      language: requestedLanguage,
      sourceVerifiedDataVersion: currentVersion,
    }).lean();

    if (cachedExplanation) {
      return res.status(200).json({
        success: true,
        message: 'Explanation retrieved from verified cache.',
        data: {
          explanation: cachedExplanation,
          cached: true,
        },
      });
    }

    // 2. Prepare verified medicines payload
    const verifiedMedicinesPayload = [];

    if (verification && verification.medicineReviews.length > 0) {
      for (const [idx, med] of verification.medicineReviews.entries()) {
        const name = med.medicineName?.correctedValue || med.medicineName?.originalValue || `Medicine #${idx + 1}`;
        const strength = med.strength?.correctedValue || med.strength?.originalValue || null;
        const dosage = med.dosage?.correctedValue || med.dosage?.originalValue || null;
        const frequency = med.frequency?.correctedValue || med.frequency?.originalValue || null;
        const duration = med.duration?.correctedValue || med.duration?.originalValue || null;
        const route = med.route?.correctedValue || med.route?.originalValue || 'Oral';
        const timing = med.timing?.correctedValue || med.timing?.originalValue || null;
        const instructions = med.instructions?.correctedValue || med.instructions?.originalValue || null;

        const isUnclear =
          med.medicineName?.status === 'UNCLEAR' ||
          med.medicineName?.status === 'REQUIRES_DOCTOR_CLARIFICATION' ||
          med.overallMedicineStatus === 'UNCLEAR' ||
          med.overallMedicineStatus === 'REQUIRES_DOCTOR_CLARIFICATION';

        verifiedMedicinesPayload.push({
          medicineName: name,
          strength,
          dosage,
          frequency,
          duration,
          route,
          timing,
          instructions,
          isUnclear,
          unclearReason: isUnclear ? 'Marked unclear during prescription verification.' : null,
        });
      }
    } else {
      // Fallback to Phase 5 extracted medicines if verification not initiated yet
      for (const med of prescription.extractedMedicines || []) {
        verifiedMedicinesPayload.push({
          medicineName: med.medicineName?.value || 'Medicine',
          strength: med.strength?.value || null,
          dosage: med.dosage?.value || null,
          frequency: med.frequency?.value || null,
          duration: med.duration?.value || null,
          route: med.route?.value || 'Oral',
          timing: med.timing?.value || null,
          instructions: med.instructions?.value || null,
          isUnclear: med.medicineName?.status === 'UNCLEAR' || med.needsReview,
          unclearReason: med.reviewReason || null,
        });
      }
    }

    // 3. Call AI microservice to generate explanation
    const explanationResult = await aiService.generatePrescriptionExplanation({
      prescriptionId: prescription._id,
      language: requestedLanguage,
      doctorName: prescription.doctorName,
      clinicOrHospital: prescription.clinicOrHospital,
      prescriptionDate: prescription.prescriptionDate ? prescription.prescriptionDate.toISOString().split('T')[0] : '',
      generalInstructions: prescription.notes || '',
      verifiedMedicines: verifiedMedicinesPayload,
      unresolvedWarnings: verification?.unresolvedReasons || [],
    });

    // 4. Save explanation in MongoDB
    const newExplanation = await PrescriptionExplanation.findOneAndUpdate(
      {
        prescription: id,
        language: requestedLanguage,
        sourceVerifiedDataVersion: currentVersion,
      },
      {
        prescription: id,
        patient: patientId,
        verification: verification?._id || null,
        sourceVerifiedDataVersion: currentVersion,
        language: requestedLanguage,
        languageName: explanationResult.languageName,
        summaryText: explanationResult.summaryText,
        generalAdviceExplanation: explanationResult.generalAdviceExplanation,
        safetyWarning: explanationResult.safetyWarning,
        medicineExplanations: explanationResult.medicineExplanations,
        providerName: explanationResult.providerName,
        modelName: explanationResult.modelName,
        generationStatus: 'GENERATED',
        disclaimer: explanationResult.disclaimer,
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Prescription explanation generated successfully.',
      data: {
        explanation: newExplanation,
        cached: false,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions/:id/explanations
 * Retrieves saved explanations for the specified language.
 */
async function getExplanation(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;
    const lang = (req.query.language || req.user.preferredLanguage || 'en').toLowerCase();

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
        message: 'Access forbidden: You do not have permission to view this explanation.',
      });
    }

    const explanation = await PrescriptionExplanation.findOne({
      prescription: id,
      language: lang,
    })
      .sort({ createdAt: -1 })
      .lean();

    // Also get all languages currently available for this prescription
    const availableLangs = await PrescriptionExplanation.find({
      prescription: id,
    })
      .distinct('language');

    return res.status(200).json({
      success: true,
      data: {
        explanation: explanation || null,
        requestedLanguage: lang,
        availableLanguages: availableLangs,
        prescription: {
          id: prescription._id,
          title: prescription.title,
          verificationStatus: prescription.verificationStatus,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  generateExplanation,
  getExplanation,
  SUPPORTED_LANGUAGES,
};
