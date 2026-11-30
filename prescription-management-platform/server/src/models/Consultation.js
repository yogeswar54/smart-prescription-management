const mongoose = require('mongoose');

/**
 * Phase 10 — Consultation Model
 *
 * Connects a Patient and an approved Doctor with explicit patient consent
 * for sharing supporting documents or specific prescriptions.
 */

const CONSULTATION_STATUSES = [
  'REQUESTED',
  'ACCEPTED',
  'REJECTED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

const supportingDocSchema = new mongoose.Schema(
  {
    originalFileName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, trim: true },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    mimeType: { type: String, required: true, trim: true },
    fileSize: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const consultationNoteSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    noteText: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Consultation note cannot exceed 2000 characters'],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const consultationSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    symptoms: {
      type: String,
      required: [true, 'Please describe your symptoms or health concerns'],
      trim: true,
      minlength: [5, 'Please provide at least 5 characters describing your concern'],
      maxlength: [2000, 'Symptoms description cannot exceed 2000 characters'],
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'te', 'hi', 'ta', 'kn', 'ml'],
      default: 'en',
    },
    preferredMode: {
      type: String,
      enum: ['CHAT', 'IN_PERSON'],
      default: 'IN_PERSON',
    },
    preferredDateTime: {
      type: Date,
      default: null,
    },
    additionalNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Additional notes cannot exceed 1000 characters'],
      default: '',
    },
    supportingDocuments: {
      type: [supportingDocSchema],
      default: [],
    },
    consentToSharePrescriptions: {
      type: Boolean,
      default: false,
    },
    authorizedPrescriptionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Prescription',
      },
    ],
    status: {
      type: String,
      enum: CONSULTATION_STATUSES,
      default: 'REQUESTED',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    doctorNotes: {
      type: [consultationNoteSchema],
      default: [],
    },
    acceptedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

consultationSchema.index({ doctor: 1, status: 1, createdAt: -1 });
consultationSchema.index({ patient: 1, createdAt: -1 });

module.exports = {
  Consultation: mongoose.model('Consultation', consultationSchema),
  CONSULTATION_STATUSES,
};
