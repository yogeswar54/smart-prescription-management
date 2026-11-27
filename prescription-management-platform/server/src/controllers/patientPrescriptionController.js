const mongoose = require('mongoose');
const Prescription = require('../models/Prescription');
const storageService = require('../services/storageService');
const aiService = require('../services/aiService');
const {
  validatePrescriptionFile,
  formatFileSize,
} = require('../utils/fileSecurity');
const { maxFileSizeBytes } = require('../middleware/upload');

/**
 * POST /api/v1/patient/prescriptions
 * Uploads a prescription image or PDF document and saves metadata in MongoDB.
 * Ensures rollback/cleanup if database persistence fails.
 */
async function uploadPrescription(req, res, next) {
  let storedFileRef = null;

  try {
    const patientId = req.user.sub;

    // 1. File presence and security verification
    const validation = validatePrescriptionFile(req.file, maxFileSizeBytes);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
        errors: [{ field: 'prescriptionDocument', message: validation.error }],
      });
    }

    // 2. Extract and sanitize optional metadata
    const {
      title,
      doctorName,
      hospitalName,
      clinicOrHospital,
      prescriptionDate,
      notes,
    } = req.body;

    const safeTitle = (title || '').trim() || 'Prescription Document';
    const safeDoctorName = (doctorName || '').trim();
    const safeHospital = (clinicOrHospital || hospitalName || '').trim();
    const safeDate = prescriptionDate && !isNaN(Date.parse(prescriptionDate))
      ? new Date(prescriptionDate)
      : new Date();
    const safeNotes = (notes || '').trim();

    // 3. Persist file to storage abstraction (Local or Cloudinary)
    storedFileRef = await storageService.uploadFile({
      buffer: req.file.buffer,
      originalname: req.file.originalname,
      mimetype: validation.detectedMime,
      size: req.file.size,
      patientId,
      extension: validation.fileExtension,
    });

    // 4. Save metadata in MongoDB associated with authenticated patient
    const newPrescription = new Prescription({
      patient: patientId,
      title: safeTitle,
      doctorName: safeDoctorName,
      clinicOrHospital: safeHospital,
      prescriptionDate: safeDate,
      notes: safeNotes,

      // File Metadata
      originalFileName: req.file.originalname,
      storedFileName: storedFileRef.storedFileName,
      storageKey: storedFileRef.storageKey,
      storageProvider: storedFileRef.storageProvider,
      mimeType: storedFileRef.mimeType,
      fileSize: storedFileRef.fileSize,
      fileExtension: storedFileRef.fileExtension,
      fileStorageReference: storedFileRef.fileStorageReference,

      uploadStatus: 'UPLOADED',
      processingStatus: 'NOT_STARTED', // Explicitly NOT_STARTED until Phase 5 OCR
    });

    await newPrescription.save();

    return res.status(201).json({
      success: true,
      message: 'Prescription document uploaded successfully.',
      data: {
        prescription: {
          id: newPrescription._id,
          title: newPrescription.title,
          doctorName: newPrescription.doctorName,
          clinicOrHospital: newPrescription.clinicOrHospital,
          prescriptionDate: newPrescription.prescriptionDate,
          notes: newPrescription.notes,
          originalFileName: newPrescription.originalFileName,
          mimeType: newPrescription.mimeType,
          fileSize: newPrescription.fileSize,
          fileSizeFormatted: formatFileSize(newPrescription.fileSize),
          fileExtension: newPrescription.fileExtension,
          uploadStatus: newPrescription.uploadStatus,
          processingStatus: newPrescription.processingStatus,
          createdAt: newPrescription.createdAt,
        },
      },
    });
  } catch (err) {
    // Rollback: if file was written to storage but saving to DB failed, clean up the file
    if (storedFileRef) {
      await storageService.deleteFile(storedFileRef);
    }
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions
 * Returns paginated prescriptions belonging to the authenticated patient.
 */
async function getMyPrescriptions(req, res, next) {
  try {
    const patientId = req.user.sub;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const filter = { patient: patientId };

    const [total, prescriptions] = await Promise.all([
      Prescription.countDocuments(filter),
      Prescription.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('-rawExtractedText -__v')
        .lean(),
    ]);

    const formatted = prescriptions.map((p) => ({
      id: p._id,
      title: p.title || 'Prescription Document',
      doctorName: p.doctorName || 'Not specified',
      clinicOrHospital: p.clinicOrHospital || 'Not specified',
      prescriptionDate: p.prescriptionDate,
      notes: p.notes || '',
      originalFileName: p.originalFileName,
      mimeType: p.mimeType,
      fileSize: p.fileSize,
      fileSizeFormatted: formatFileSize(p.fileSize),
      fileExtension: p.fileExtension,
      uploadStatus: p.uploadStatus,
      processingStatus: p.processingStatus,
      createdAt: p.createdAt,
    }));

    return res.status(200).json({
      success: true,
      message: 'Prescriptions retrieved',
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
      data: {
        prescriptions: formatted,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions/:id
 * Retrieves metadata for a single prescription.
 * Strict ownership check: patient can only view their own prescription.
 */
async function getPrescriptionById(req, res, next) {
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

    // Role Ownership Security Check
    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not have permission to access this prescription document.',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        prescription: {
          id: prescription._id,
          title: prescription.title,
          doctorName: prescription.doctorName,
          clinicOrHospital: prescription.clinicOrHospital,
          prescriptionDate: prescription.prescriptionDate,
          notes: prescription.notes,
          originalFileName: prescription.originalFileName,
          mimeType: prescription.mimeType,
          fileSize: prescription.fileSize,
          fileSizeFormatted: formatFileSize(prescription.fileSize),
          fileExtension: prescription.fileExtension,
          uploadStatus: prescription.uploadStatus,
          processingStatus: prescription.processingStatus,
          createdAt: prescription.createdAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions/:id/file
 * Streams the private prescription document to the authenticated owner.
 * Never exposes public permanent URLs.
 */
async function getPrescriptionFile(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const prescription = await Prescription.findById(id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription document not found.',
      });
    }

    // Strict Ownership Check
    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You are not authorized to view this document.',
      });
    }

    const fileAccess = await storageService.getPrivateFileStream(prescription);

    // If cloud storage returned a signed redirect URL
    if (fileAccess.redirectUrl) {
      return res.redirect(fileAccess.redirectUrl);
    }

    // Local Private Disk Streaming with Safe Headers
    res.setHeader('Content-Type', fileAccess.mimeType);
    res.setHeader('Content-Length', fileAccess.fileSize);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');

    const downloadMode = req.query.download === 'true';
    const disposition = downloadMode ? 'attachment' : 'inline';
    const sanitizedName = prescription.originalFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `${disposition}; filename="${sanitizedName}"`);

    fileAccess.stream.on('error', (streamErr) => {
      console.error('[Stream Error]', streamErr);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Could not stream prescription file.' });
      }
    });

    fileAccess.stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/patient/prescriptions/:id
 * Removes a prescription document and its stored file with ownership check.
 */
async function deletePrescription(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const prescription = await Prescription.findById(id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found.',
      });
    }

    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You are not authorized to delete this prescription.',
      });
    }

    // 1. Delete physical/cloud file
    await storageService.deleteFile(prescription);

    // 2. Remove database record
    await Prescription.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: 'Prescription document and record deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/prescriptions/:id/analyze
 * Triggers OCR and AI extraction on an existing stored prescription.
 * Strict ownership check: only the patient who owns the prescription can trigger analysis.
 */
async function analyzePrescription(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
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
        message: 'Access forbidden: You are not authorized to analyze this prescription document.',
      });
    }

    // Duplicate concurrent processing check
    if (prescription.processingStatus === 'PROCESSING') {
      return res.status(409).json({
        success: false,
        message: 'Prescription analysis is already in progress. Please wait for it to complete.',
      });
    }

    // Update status to PROCESSING
    prescription.processingStatus = 'PROCESSING';
    prescription.processingStartedAt = new Date();
    prescription.processingError = null;
    await prescription.save();

    try {
      // 1. Retrieve the file buffer safely
      const fileBuffer = await storageService.getPrivateFileBuffer(prescription);

      // 2. Call the AI microservice
      const analysisResult = await aiService.analyzePrescriptionDocument({
        fileBuffer,
        fileName: prescription.originalFileName,
        mimeType: prescription.mimeType,
        metadata: {
          prescriptionId: prescription._id,
          patientId,
          doctorName: prescription.doctorName,
          clinicOrHospital: prescription.clinicOrHospital,
        },
      });

      // 3. Save extraction results to MongoDB
      prescription.ocrResult = analysisResult.ocrResult;
      prescription.extractedPrescriptionDetails = analysisResult.prescriptionDetails;
      prescription.extractedMedicines = analysisResult.extractedMedicines;
      prescription.medicineCount = analysisResult.medicineCount || 0;
      prescription.reviewRequired = Boolean(analysisResult.reviewRequired);
      prescription.reviewReasons = analysisResult.reviewReasons || [];
      prescription.providerName = analysisResult.providerName;
      prescription.modelName = analysisResult.modelName;
      prescription.processingStatus = analysisResult.processingStatus;
      prescription.processingCompletedAt = new Date(analysisResult.processingCompletedAt || Date.now());
      prescription.rawExtractedText = analysisResult.ocrResult?.fullText || '';
      prescription.disclaimer = analysisResult.disclaimer || prescription.disclaimer;

      await prescription.save();

      return res.status(200).json({
        success: true,
        message: 'Prescription analysis completed successfully.',
        data: {
          prescriptionId: prescription._id,
          processingStatus: prescription.processingStatus,
          reviewRequired: prescription.reviewRequired,
          reviewReasons: prescription.reviewReasons,
          ocrResult: prescription.ocrResult,
          prescriptionDetails: prescription.extractedPrescriptionDetails,
          extractedMedicines: prescription.extractedMedicines,
          medicineCount: prescription.medicineCount,
          pageCount: prescription.ocrResult?.pageCount || 1,
          providerName: prescription.providerName,
          modelName: prescription.modelName,
          processingStartedAt: prescription.processingStartedAt,
          processingCompletedAt: prescription.processingCompletedAt,
          disclaimer: prescription.disclaimer,
        },
      });
    } catch (procErr) {
      prescription.processingStatus = 'FAILED';
      prescription.processingError = procErr.message;
      prescription.processingCompletedAt = new Date();
      await prescription.save();

      const statusCode = procErr.status || 500;
      return res.status(statusCode).json({
        success: false,
        message: procErr.message || 'Prescription intelligence processing failed.',
        error: procErr.message,
      });
    }
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/prescriptions/:id/analysis
 * Retrieves persisted OCR and extraction analysis results.
 */
async function getPrescriptionAnalysis(req, res, next) {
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

    // Role ownership check
    if (prescription.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not have permission to access this prescription analysis.',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        prescriptionId: prescription._id,
        title: prescription.title,
        originalFileName: prescription.originalFileName,
        mimeType: prescription.mimeType,
        processingStatus: prescription.processingStatus,
        reviewRequired: prescription.reviewRequired,
        reviewReasons: prescription.reviewReasons || [],
        ocrResult: prescription.ocrResult || { pages: [], fullText: '', averageConfidence: 0 },
        prescriptionDetails: prescription.extractedPrescriptionDetails || {},
        extractedMedicines: prescription.extractedMedicines || [],
        medicineCount: prescription.medicineCount || 0,
        providerName: prescription.providerName || '',
        modelName: prescription.modelName || '',
        processingStartedAt: prescription.processingStartedAt,
        processingCompletedAt: prescription.processingCompletedAt,
        processingError: prescription.processingError,
        disclaimer:
          prescription.disclaimer ||
          'AI-extracted information may contain errors. Always verify prescription details with your doctor or pharmacist before following them.',
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadPrescription,
  getMyPrescriptions,
  getPrescriptionById,
  getPrescriptionFile,
  deletePrescription,
  analyzePrescription,
  getPrescriptionAnalysis,
};
