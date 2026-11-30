const mongoose = require('mongoose');

/**
 * Phase 10 — DoctorProfile Model
 *
 * Stores professional details, verification document references (private storage),
 * approval status, and admin audit trail separately from the base User model.
 */

const DOCTOR_APPROVAL_STATUSES = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED'];
const CONSULTATION_MODES = ['CHAT', 'IN_PERSON'];

const verificationDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      enum: ['REGISTRATION_CERTIFICATE', 'QUALIFICATION_CERTIFICATE', 'OTHER'],
      default: 'OTHER',
    },
    originalFileName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, trim: true },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    mimeType: { type: String, required: true, trim: true },
    fileSize: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const doctorAuditEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['REGISTERED', 'APPROVED', 'REJECTED', 'SUSPENDED', 'PROFILE_UPDATED'],
      required: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reason: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const doctorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY', ''],
      default: '',
    },
    medicalRegistrationNumber: {
      type: String,
      required: [true, 'Medical registration number is required'],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
      maxlength: [150, 'Qualification cannot exceed 150 characters'],
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
      maxlength: [150, 'Specialization cannot exceed 150 characters'],
      index: true,
    },
    yearsOfExperience: {
      type: Number,
      required: [true, 'Years of experience is required'],
      min: [0, 'Years of experience cannot be negative'],
      max: [70, 'Years of experience seems invalid'],
    },
    hospitalName: {
      type: String,
      required: [true, 'Hospital or clinic name is required'],
      trim: true,
      maxlength: [200, 'Hospital/clinic name cannot exceed 200 characters'],
    },
    hospitalAddress: {
      type: String,
      required: [true, 'Hospital or clinic address is required'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    supportedConsultationModes: {
      type: [String],
      enum: CONSULTATION_MODES,
      default: ['IN_PERSON', 'CHAT'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Select at least one supported consultation mode.',
      },
    },
    verificationDocuments: {
      type: [verificationDocumentSchema],
      default: [],
    },
    approvalStatus: {
      type: String,
      enum: DOCTOR_APPROVAL_STATUSES,
      default: 'PENDING_APPROVAL',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    auditLog: {
      type: [doctorAuditEntrySchema],
      default: () => [{ action: 'REGISTERED', timestamp: new Date() }],
    },
  },
  {
    timestamps: true,
  }
);

doctorProfileSchema.index({ specialization: 1, approvalStatus: 1 });

module.exports = {
  DoctorProfile: mongoose.model('DoctorProfile', doctorProfileSchema),
  DOCTOR_APPROVAL_STATUSES,
  CONSULTATION_MODES,
};
