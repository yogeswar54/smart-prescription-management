const mongoose = require('mongoose');
const crypto = require('crypto');

/**
 * Phase 7 — Medication Reminder Model
 *
 * Stores individual reminder occurrences for confirmed medication schedules.
 * Each record is a single "fire at this time for this medicine" entry.
 *
 * Key design decisions:
 * - Stored persistently in MongoDB (survives server restarts).
 * - Idempotency key prevents duplicate sends on retry/restart.
 * - scheduledAt is stored in UTC; timezone on the parent schedule is used for display.
 * - Notifications use a provider abstraction (in-app, browser push, etc.).
 */

const NOTIFICATION_STATUSES = [
  'PENDING',
  'PROCESSING',
  'SENT',
  'FAILED',
  'CANCELLED',
];

const medicationReminderSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationSchedule',
      required: true,
      index: true,
    },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
    },

    // Medicine info snapshot (denormalized for fast reads without join)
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
    additionalInstructions: {
      type: String,
      trim: true,
      default: '',
    },

    // When this reminder should fire (UTC)
    scheduledAt: {
      type: Date,
      required: [true, 'Scheduled time is required'],
      index: true,
    },

    // Patient's timezone for display
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },

    // Notification delivery status
    notificationStatus: {
      type: String,
      enum: NOTIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    retryCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },

    // Idempotency key — prevents the same reminder from being sent twice
    // even if the worker processes it again after a crash/restart.
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    // Notification channels used
    notificationChannels: {
      type: [String], // e.g. ['in_app', 'browser']
      default: ['in_app'],
    },

    // Phase 8 Follow-up & Guardian Escalation tracking
    followUpCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastFollowUpAt: {
      type: Date,
      default: null,
    },
    guardianEscalated: {
      type: Boolean,
      default: false,
      index: true,
    },
    guardianEscalatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Efficient query for the reminder worker: find PENDING reminders that are due
medicationReminderSchema.index({ notificationStatus: 1, scheduledAt: 1 });

// Efficient query for "today's reminders" per patient
medicationReminderSchema.index({ patient: 1, scheduledAt: 1 });

// Prevent duplicate reminders for the same schedule at the same time
medicationReminderSchema.index(
  { schedule: 1, scheduledAt: 1 },
  { unique: true }
);

/**
 * Static method: generate a deterministic idempotency key
 * so that re-running the schedule generator does not create duplicates.
 */
medicationReminderSchema.statics.generateIdempotencyKey = function (
  scheduleId,
  scheduledAt
) {
  const raw = `${scheduleId}_${new Date(scheduledAt).toISOString()}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 40);
};

module.exports = {
  MedicationReminder: mongoose.model('MedicationReminder', medicationReminderSchema),
  NOTIFICATION_STATUSES,
};
