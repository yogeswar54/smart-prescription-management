const mongoose = require('mongoose');
const crypto = require('crypto');

/**
 * Phase 8 — Guardian Notification Model
 *
 * Stores follow-up notifications sent to a patient's guardian after repeated
 * unconfirmed medication reminders, only when explicit consent is active.
 *
 * Privacy-by-design:
 * - Message text never includes sensitive prescription or diagnosis details.
 * - idempotencyKey prevents duplicate guardian notifications for the same reminder.
 */

const GUARDIAN_NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'FAILED', 'CANCELLED'];

const guardianNotificationSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    guardian: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guardian',
      required: true,
    },
    reminder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationReminder',
      required: true,
      index: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationSchedule',
      required: true,
    },
    notificationReason: {
      type: String,
      required: true,
      default: 'REPEATED_UNCONFIRMED_REMINDER',
      trim: true,
    },
    notificationChannel: {
      type: String,
      enum: ['IN_APP', 'EMAIL', 'SMS'],
      required: true,
    },
    notificationMessage: {
      type: String,
      required: true,
      default:
        'Medication follow-up: The scheduled medication reminder for the patient has not been confirmed. Please check with them.',
      trim: true,
    },
    notificationStatus: {
      type: String,
      enum: GUARDIAN_NOTIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    attemptCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: '',
      trim: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

guardianNotificationSchema.index({ patient: 1, createdAt: -1 });
guardianNotificationSchema.index({ notificationStatus: 1, attemptCount: 1 });

guardianNotificationSchema.statics.generateIdempotencyKey = function (
  guardianId,
  reminderId
) {
  const raw = `guardian_${guardianId}_${reminderId}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 40);
};

module.exports = {
  GuardianNotification: mongoose.model('GuardianNotification', guardianNotificationSchema),
  GUARDIAN_NOTIFICATION_STATUSES,
};
