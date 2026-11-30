const mongoose = require('mongoose');

/**
 * Medication sub-schema (Preserved for Phase 5 OCR & Extraction)
 * Healthcare safety principle:
 * The application assists patients in following doctor-approved instructions.
 * It must never independently diagnose diseases or alter prescribed doses.
 */
const medicationSchema = new mongoose.Schema(
  {
    medicineName: {
      type: String,
      trim: true,
      default: '',
    },
    dosage: {
      type: String,
      trim: true,
      default: '',
    },
    frequency: {
      type: String,
      trim: true,
      default: '',
    },
    duration: {
      type: String,
      trim: true,
      default: '',
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
    },
    timing: {
      type: [String],
      default: [],
    },
  },
  { _id: true }
);

/**
 * Prescription Schema (Phase 4 Document Storage & Metadata)
 * Associated with the authenticated patient.
 * File binaries are stored in private storage (local or cloud); only metadata is stored in MongoDB.
 */
const prescriptionSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Prescription must belong to an authenticated patient'],
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
      default: 'Doctor Prescription',
    },
    doctorName: {
      type: String,
      trim: true,
      maxlength: [100, 'Doctor name cannot exceed 100 characters'],
      default: '',
    },
    clinicOrHospital: {
      type: String,
      trim: true,
      maxlength: [150, 'Hospital/clinic name cannot exceed 150 characters'],
      default: '',
    },
    prescriptionDate: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
    },

    // Phase 10 Doctor Prescription Provenance
    sourceType: {
      type: String,
      enum: ['PATIENT_UPLOADED', 'DOCTOR_ISSUED'],
      default: 'PATIENT_UPLOADED',
      index: true,
    },
    issuedByDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      default: null,
      index: true,
    },
    doctorApprovalStatus: {
      type: String,
      enum: ['NOT_APPLICABLE', 'DOCTOR_ISSUED'],
      default: 'NOT_APPLICABLE',
    },

    // File Storage Metadata (optional for structured doctor-issued prescriptions without attachment)
    originalFileName: {
      type: String,
      trim: true,
      default: '',
    },
    storedFileName: {
      type: String,
      trim: true,
      default: '',
    },
    storageKey: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    storageProvider: {
      type: String,
      enum: ['local', 'cloudinary', 'none'],
      default: 'local',
    },
    mimeType: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
      min: [0, 'File size cannot be negative'],
    },
    fileExtension: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    fileStorageReference: {
      type: String,
      trim: true,
      default: '',
    },

    // Lifecycle Statuses
    uploadStatus: {
      type: String,
      enum: ['UPLOADED', 'UPLOAD_FAILED'],
      default: 'UPLOADED',
      index: true,
    },
    processingStatus: {
      type: String,
      enum: [
        'NOT_STARTED',
        'PENDING',
        'PROCESSING',
        'OCR_COMPLETED',
        'EXTRACTION_COMPLETED',
        'REVIEW_REQUIRED',
        'FAILED',
      ],
      default: 'NOT_STARTED',
      index: true,
    },

    // Phase 6 Patient Verification Status
    verificationStatus: {
      type: String,
      enum: [
        'NOT_STARTED',
        'IN_PROGRESS',
        'NEEDS_CLARIFICATION',
        'VERIFIED_BY_PATIENT',
        'REQUIRES_REVIEW',
      ],
      default: 'NOT_STARTED',
      index: true,
    },

    // Phase 5 AI/OCR Processing Results
    ocrResult: {
      fullText: { type: String, default: '' },
      pageCount: { type: Number, default: 0 },
      averageConfidence: { type: Number, default: 0 },
      engine: { type: String, default: '' },
      status: { type: String, default: '' },
      pages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    extractedPrescriptionDetails: {
      doctorName: { type: mongoose.Schema.Types.Mixed, default: null },
      clinicOrHospital: { type: mongoose.Schema.Types.Mixed, default: null },
      prescriptionDate: { type: mongoose.Schema.Types.Mixed, default: null },
      patientName: { type: mongoose.Schema.Types.Mixed, default: null },
      generalInstructions: { type: mongoose.Schema.Types.Mixed, default: null },
      additionalNotes: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    extractedMedicines: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    medicineCount: {
      type: Number,
      default: 0,
    },
    reviewRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    reviewReasons: {
      type: [String],
      default: [],
    },
    providerName: {
      type: String,
      default: '',
    },
    modelName: {
      type: String,
      default: '',
    },
    processingStartedAt: {
      type: Date,
      default: null,
    },
    processingCompletedAt: {
      type: Date,
      default: null,
    },
    processingError: {
      type: String,
      default: null,
    },
    disclaimer: {
      type: String,
      default:
        'AI-extracted information may contain errors. Always verify prescription details with your doctor or pharmacist before following them.',
    },

    // Legacy fields preserved for backward compatibility
    medications: {
      type: [medicationSchema],
      default: [],
    },
    rawExtractedText: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual alias for patientId
prescriptionSchema.virtual('patientId').get(function () {
  return this.patient;
});

// Compound index for efficient patient timeline queries
prescriptionSchema.index({ patient: 1, createdAt: -1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
