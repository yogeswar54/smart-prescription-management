const mongoose = require('mongoose');

const SUPPORTED_LANGUAGES = ['en', 'te', 'hi', 'ta', 'kn', 'ml'];

const prescriptionExplanationSchema = new mongoose.Schema(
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
    verification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PrescriptionVerification',
      default: null,
      index: true,
    },
    sourceVerifiedDataVersion: {
      type: Number,
      default: 1,
    },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      required: true,
      index: true,
    },
    languageName: {
      type: String,
      default: 'English',
    },
    summaryText: {
      type: String,
      default: '',
    },
    generalAdviceExplanation: {
      type: String,
      default: null,
    },
    safetyWarning: {
      type: String,
      default: '',
    },
    medicineExplanations: [
      {
        medicineName: { type: String, required: true },
        strength: { type: String, default: null },
        prescribedDosage: { type: String, default: null },
        frequency: { type: String, default: null },
        duration: { type: String, default: null },
        route: { type: String, default: null },
        timing: { type: String, default: null },
        instructions: { type: String, default: null },
        simpleExplanation: { type: String, required: true },
        unresolvedFlags: { type: [String], default: [] },
      },
    ],
    providerName: {
      type: String,
      default: 'RuleBased-Multilingual-Engine',
    },
    modelName: {
      type: String,
      default: 'clinical-multilingual-v1',
    },
    generationStatus: {
      type: String,
      enum: ['NOT_GENERATED', 'GENERATING', 'GENERATED', 'FAILED'],
      default: 'GENERATED',
    },
    disclaimer: {
      type: String,
      default:
        "These explanations are generated to help you understand your doctor's prescription. They are not a replacement for medical advice. If any instruction is unclear, contact your doctor or pharmacist before taking action.",
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for fast language-cached queries
prescriptionExplanationSchema.index(
  { prescription: 1, language: 1, sourceVerifiedDataVersion: 1 },
  { unique: true }
);

module.exports = mongoose.model('PrescriptionExplanation', prescriptionExplanationSchema);
