const mongoose = require('mongoose');

/**
 * Phase 7 — Medication Schedule Model
 *
 * Stores confirmed medication schedules derived from patient-verified prescriptions.
 * Each schedule represents ONE medicine from a prescription with its timing configuration.
 *
 * Healthcare safety:
 * - Only verified prescriptions may generate schedules.
 * - Original prescription instructions are preserved verbatim.
 * - Patient-selected reminder times are stored separately from doctor instructions.
 * - Schedule activation requires explicit patient confirmation.
 */

const SCHEDULE_STATUSES = [
  'DRAFT',
  'PENDING_CONFIRMATION',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'REQUIRES_CLARIFICATION',
];

const medicationScheduleSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Schedule must belong to an authenticated patient'],
      index: true,
    },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: [true, 'Schedule must reference a prescription'],
      index: true,
    },
    prescriptionVerification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PrescriptionVerification',
      required: [true, 'Schedule must reference a completed verification'],
    },

    // Medicine identification (from verified extraction)
    medicineIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    medicineName: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
    },
    brandName: {
      type: String,
      trim: true,
      default: '',
    },
    strength: {
      type: String,
      trim: true,
      default: '',
    },

    // Prescription instructions (preserved from verified data — never modified)
    prescribedDosage: {
      type: String,
      required: [true, 'Prescribed dosage is required'],
      trim: true,
    },
    frequency: {
      type: String,
      required: [true, 'Frequency is required'],
      trim: true,
    },
    duration: {
      type: String,
      trim: true,
      default: '',
    },
    route: {
      type: String,
      trim: true,
      default: 'Oral',
    },

    // Doctor-provided timing instructions (verbatim from prescription)
    originalTimingInstructions: {
      type: String,
      trim: true,
      default: '',
    },

    // Patient-selected reminder times (editable by patient, NOT doctor instructions)
    patientReminderTimes: {
      type: [String], // e.g. ['08:00', '14:00', '20:00']
      default: [],
      validate: {
        validator: function (arr) {
          return arr.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
        },
        message: 'Reminder times must be in HH:MM 24-hour format.',
      },
    },

    // Schedule date boundaries
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      default: null, // null = ongoing / not specified
    },

    // Timezone for correct local time display and reminder scheduling
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },

    // Additional instructions (preserved from prescription)
    additionalInstructions: {
      type: String,
      trim: true,
      default: '',
    },

    // Schedule lifecycle
    status: {
      type: String,
      enum: SCHEDULE_STATUSES,
      default: 'DRAFT',
      index: true,
    },
    patientConfirmedAt: {
      type: Date,
      default: null,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },

    // Safety flags
    hasTimingGaps: {
      type: Boolean,
      default: false,
    },
    timingGapReasons: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate schedules for the same medicine on the same prescription
medicationScheduleSchema.index(
  { patient: 1, prescription: 1, medicineIndex: 1 },
  { unique: true }
);

// Efficient queries for active schedules and due date checks
medicationScheduleSchema.index({ patient: 1, status: 1 });
medicationScheduleSchema.index({ status: 1, endDate: 1 });

module.exports = {
  MedicationSchedule: mongoose.model('MedicationSchedule', medicationScheduleSchema),
  SCHEDULE_STATUSES,
};
