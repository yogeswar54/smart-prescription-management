const mongoose = require('mongoose');

/**
 * Phase 8 — Medication Adherence Model
 *
 * Tracks patient confirmation status for each scheduled medication reminder.
 *
 * Healthcare safety principles:
 * - An unconfirmed (PENDING) reminder is NOT treated as proof of a missed dose.
 * - MISSED is applied only after the configured grace period without confirmation.
 * - TAKEN and SKIPPED records are preserved and never silently overwritten.
 * - Status transitions are recorded in statusHistory for full auditability.
 */

const ADHERENCE_STATUSES = ['PENDING', 'TAKEN', 'SKIPPED', 'MISSED'];

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ADHERENCE_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const medicationAdherenceSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Adherence record must belong to a patient'],
      index: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationSchedule',
      required: [true, 'Adherence record must reference a schedule'],
      index: true,
    },
    reminder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationReminder',
      required: [true, 'Adherence record must reference a reminder'],
      unique: true, // Prevents duplicate adherence records for the same reminder
      index: true,
    },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
    },
    medicineIndex: {
      type: Number,
      default: 0,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
    },
    strength: {
      type: String,
      trim: true,
      default: '',
    },
    prescribedDosage: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    actualTakenAt: {
      type: Date,
      default: null,
    },
    skippedAt: {
      type: Date,
      default: null,
    },
    missedMarkedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ADHERENCE_STATUSES,
      default: 'PENDING',
      index: true,
    },
    skippedReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Skipped reason cannot exceed 300 characters'],
      default: '',
    },
    patientTimezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },
    statusUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: () => [{ status: 'PENDING', changedAt: new Date(), note: 'Initial scheduled dose' }],
    },
  },
  {
    timestamps: true,
  }
);

medicationAdherenceSchema.index({ patient: 1, scheduledAt: -1 });
medicationAdherenceSchema.index({ patient: 1, status: 1, scheduledAt: -1 });
medicationAdherenceSchema.index({ status: 1, scheduledAt: 1 });

module.exports = {
  MedicationAdherence: mongoose.model('MedicationAdherence', medicationAdherenceSchema),
  ADHERENCE_STATUSES,
};
