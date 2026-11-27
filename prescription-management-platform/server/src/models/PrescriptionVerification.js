const mongoose = require('mongoose');

const FIELD_STATUSES = [
  'UNREVIEWED',
  'CONFIRMED',
  'CORRECTED',
  'UNCLEAR',
  'NOT_FOUND',
  'REQUIRES_DOCTOR_CLARIFICATION',
];

const VERIFICATION_STATUSES = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'NEEDS_CLARIFICATION',
  'VERIFIED_BY_PATIENT',
  'REQUIRES_REVIEW',
];

const singleFieldReviewSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: FIELD_STATUSES,
      default: 'UNREVIEWED',
    },
    originalValue: { type: String, default: null },
    correctedValue: { type: String, default: null },
    reason: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { _id: false }
);

const medicineReviewSchema = new mongoose.Schema(
  {
    medicineIndex: { type: Number, required: true },
    medicineName: { type: singleFieldReviewSchema, default: () => ({}) },
    strength: { type: singleFieldReviewSchema, default: () => ({}) },
    dosage: { type: singleFieldReviewSchema, default: () => ({}) },
    frequency: { type: singleFieldReviewSchema, default: () => ({}) },
    duration: { type: singleFieldReviewSchema, default: () => ({}) },
    route: { type: singleFieldReviewSchema, default: () => ({}) },
    timing: { type: singleFieldReviewSchema, default: () => ({}) },
    instructions: { type: singleFieldReviewSchema, default: () => ({}) },
    overallMedicineStatus: {
      type: String,
      enum: [
        'UNREVIEWED',
        'CONFIRMED',
        'CORRECTED',
        'UNCLEAR',
        'REQUIRES_DOCTOR_CLARIFICATION',
      ],
      default: 'UNREVIEWED',
    },
    reviewedAt: { type: Date, default: null },
  },
  { _id: true }
);

const prescriptionVerificationSchema = new mongoose.Schema(
  {
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
      index: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'NOT_STARTED',
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    reviewedFields: {
      doctorName: { type: singleFieldReviewSchema, default: () => ({}) },
      clinicOrHospital: { type: singleFieldReviewSchema, default: () => ({}) },
      prescriptionDate: { type: singleFieldReviewSchema, default: () => ({}) },
      patientName: { type: singleFieldReviewSchema, default: () => ({}) },
      generalInstructions: { type: singleFieldReviewSchema, default: () => ({}) },
    },
    medicineReviews: {
      type: [medicineReviewSchema],
      default: [],
    },
    unresolvedFieldsCount: {
      type: Number,
      default: 0,
    },
    unresolvedReasons: {
      type: [String],
      default: [],
    },
    patientNotes: {
      type: String,
      trim: true,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    lastUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

prescriptionVerificationSchema.index({ prescription: 1, patient: 1 });

module.exports = mongoose.model('PrescriptionVerification', prescriptionVerificationSchema);
