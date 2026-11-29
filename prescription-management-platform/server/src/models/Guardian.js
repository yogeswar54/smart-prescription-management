const mongoose = require('mongoose');

/**
 * Phase 8 — Guardian Model
 *
 * Stores a patient's designated caregiver/guardian and explicit consent state.
 * Notifications remain disabled until the patient explicitly enables them and gives consent.
 */

const GUARDIAN_CHANNELS = ['IN_APP', 'EMAIL', 'SMS'];

const consentAuditSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['CONSENT_GIVEN', 'CONSENT_REVOKED', 'NOTIFICATIONS_ENABLED', 'NOTIFICATIONS_DISABLED', 'DETAILS_UPDATED'],
      required: true,
    },
    timestamp: {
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

const guardianSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Guardian must belong to a patient'],
      unique: true,
      index: true,
    },
    guardianName: {
      type: String,
      required: [true, 'Guardian name is required'],
      trim: true,
      minlength: [2, 'Guardian name must be at least 2 characters'],
      maxlength: [100, 'Guardian name cannot exceed 100 characters'],
    },
    guardianPhone: {
      type: String,
      required: [true, 'Guardian mobile number is required'],
      trim: true,
      match: [/^\+?[1-9]\d{6,14}$/, 'Please enter a valid mobile number'],
    },
    guardianEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: function (v) {
          return !v || /^\S+@\S+\.\S+$/.test(v);
        },
        message: 'Please enter a valid email address',
      },
    },
    preferredNotificationChannel: {
      type: String,
      enum: GUARDIAN_CHANNELS,
      default: 'IN_APP',
    },
    notificationEnabled: {
      type: Boolean,
      default: false,
    },
    consentGiven: {
      type: Boolean,
      default: false,
    },
    consentTimestamp: {
      type: Date,
      default: null,
    },
    consentRevokedAt: {
      type: Date,
      default: null,
    },
    consentAuditLog: {
      type: [consentAuditSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = {
  Guardian: mongoose.model('Guardian', guardianSchema),
  GUARDIAN_CHANNELS,
};
