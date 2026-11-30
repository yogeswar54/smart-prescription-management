const mongoose = require('mongoose');

/**
 * Phase 7 — In-App Notification Model
 *
 * Stores notification records delivered within the application.
 * Privacy: Generic titles hide medicine names from notification previews.
 * Full details are shown only inside the authenticated app.
 */

const inAppNotificationSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reminder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicationReminder',
      default: null,
    },

    // Generic title (safe for lock screens / notification previews)
    title: {
      type: String,
      required: true,
      default: 'Medication Reminder',
      trim: true,
    },
    // Generic message (no sensitive info)
    message: {
      type: String,
      required: true,
      default: 'You have a scheduled medication reminder. Open the application to view details.',
      trim: true,
    },

    // Detailed info (shown only inside authenticated app)
    detailedInfo: {
      medicineName: { type: String, default: '' },
      strength: { type: String, default: '' },
      dosage: { type: String, default: '' },
      instructions: { type: String, default: '' },
      scheduledTime: { type: String, default: '' },
    },

    type: {
      type: String,
      enum: ['MEDICATION_REMINDER', 'SCHEDULE_UPDATE', 'SYSTEM', 'PHARMACY_ORDER'],
      default: 'MEDICATION_REMINDER',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

inAppNotificationSchema.index({ patient: 1, createdAt: -1 });
inAppNotificationSchema.index({ patient: 1, isRead: 1 });

module.exports = mongoose.model('InAppNotification', inAppNotificationSchema);
