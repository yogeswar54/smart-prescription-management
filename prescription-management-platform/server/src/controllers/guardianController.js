const { z } = require('zod');
const { Guardian, GUARDIAN_CHANNELS } = require('../models/Guardian');
const { GuardianNotification } = require('../models/GuardianNotification');

/**
 * Phase 8 — Guardian Management & Notification History Controller
 *
 * Security & Consent Rules:
 * - Guardian notifications remain disabled until explicit consent is granted.
 * - Consent revocation takes effect immediately and cancels pending notifications.
 * - Patients can only view/manage their own guardian record.
 */

const guardianPayloadSchema = z.object({
  guardianName: z
    .string({ required_error: 'Guardian name is required' })
    .trim()
    .min(2, 'Guardian name must be at least 2 characters')
    .max(100, 'Guardian name cannot exceed 100 characters'),
  guardianPhone: z
    .string({ required_error: 'Guardian mobile number is required' })
    .trim()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Please enter a valid mobile number (e.g. +919876543210)'),
  guardianEmail: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),
  preferredNotificationChannel: z.enum(GUARDIAN_CHANNELS).optional().default('IN_APP'),
  notificationEnabled: z.boolean().optional().default(false),
  consentGiven: z.boolean().optional().default(false),
});

const guardianUpdateSchema = guardianPayloadSchema.partial();

const consentUpdateSchema = z.object({
  consentGiven: z.boolean({ required_error: 'consentGiven boolean is required' }),
  notificationEnabled: z.boolean().optional(),
});

/**
 * GET /api/v1/patient/guardian
 */
async function getGuardian(req, res, next) {
  try {
    const patientId = req.user.sub;
    const guardian = await Guardian.findOne({ patient: patientId }).lean();

    return res.status(200).json({
      success: true,
      data: { guardian: guardian || null },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/guardian
 */
async function createOrSetGuardian(req, res, next) {
  try {
    const patientId = req.user.sub;
    const parsed = guardianPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid guardian details.',
      });
    }

    const existing = await Guardian.findOne({ patient: patientId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A guardian is already configured. Use PATCH to update guardian details.',
      });
    }

    const {
      guardianName,
      guardianPhone,
      guardianEmail,
      preferredNotificationChannel,
      notificationEnabled,
      consentGiven,
    } = parsed.data;

    if (preferredNotificationChannel === 'EMAIL' && !guardianEmail) {
      return res.status(400).json({
        success: false,
        message: 'Guardian email address is required when EMAIL channel is selected.',
      });
    }

    const now = new Date();
    // Enforce rule: notifications cannot be enabled without explicit consent
    const effectiveConsent = Boolean(consentGiven);
    const effectiveEnabled = effectiveConsent ? Boolean(notificationEnabled) : false;

    const auditEntries = [{ action: 'DETAILS_UPDATED', timestamp: now, note: 'Guardian added' }];
    if (effectiveConsent) {
      auditEntries.push({ action: 'CONSENT_GIVEN', timestamp: now, note: 'Explicit consent provided' });
    }

    const guardian = await Guardian.create({
      patient: patientId,
      guardianName,
      guardianPhone,
      guardianEmail: guardianEmail || '',
      preferredNotificationChannel,
      notificationEnabled: effectiveEnabled,
      consentGiven: effectiveConsent,
      consentTimestamp: effectiveConsent ? now : null,
      consentRevokedAt: null,
      consentAuditLog: auditEntries,
    });

    return res.status(201).json({
      success: true,
      message: 'Guardian saved successfully.',
      data: { guardian },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/guardian
 */
async function updateGuardian(req, res, next) {
  try {
    const patientId = req.user.sub;
    const parsed = guardianUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid guardian update payload.',
      });
    }

    const guardian = await Guardian.findOne({ patient: patientId });
    if (!guardian) {
      return res.status(404).json({
        success: false,
        message: 'No guardian configured yet.',
      });
    }

    const {
      guardianName,
      guardianPhone,
      guardianEmail,
      preferredNotificationChannel,
      notificationEnabled,
      consentGiven,
    } = parsed.data;

    const nextEmail = guardianEmail !== undefined ? guardianEmail : guardian.guardianEmail;
    const nextChannel = preferredNotificationChannel || guardian.preferredNotificationChannel;
    if (nextChannel === 'EMAIL' && !nextEmail) {
      return res.status(400).json({
        success: false,
        message: 'Guardian email address is required when EMAIL channel is selected.',
      });
    }

    if (guardianName !== undefined) guardian.guardianName = guardianName;
    if (guardianPhone !== undefined) guardian.guardianPhone = guardianPhone;
    if (guardianEmail !== undefined) guardian.guardianEmail = guardianEmail;
    if (preferredNotificationChannel !== undefined) {
      guardian.preferredNotificationChannel = preferredNotificationChannel;
    }

    const now = new Date();
    if (consentGiven !== undefined) {
      if (consentGiven && !guardian.consentGiven) {
        guardian.consentGiven = true;
        guardian.consentTimestamp = now;
        guardian.consentRevokedAt = null;
        guardian.consentAuditLog.push({ action: 'CONSENT_GIVEN', timestamp: now });
      } else if (!consentGiven && guardian.consentGiven) {
        guardian.consentGiven = false;
        guardian.notificationEnabled = false;
        guardian.consentRevokedAt = now;
        guardian.consentAuditLog.push({ action: 'CONSENT_REVOKED', timestamp: now });
        await cancelPendingGuardianNotifications(patientId);
      }
    }

    if (notificationEnabled !== undefined) {
      if (notificationEnabled && !guardian.consentGiven) {
        return res.status(400).json({
          success: false,
          message: 'Explicit guardian consent is required before enabling notifications.',
        });
      }
      guardian.notificationEnabled = notificationEnabled;
      guardian.consentAuditLog.push({
        action: notificationEnabled ? 'NOTIFICATIONS_ENABLED' : 'NOTIFICATIONS_DISABLED',
        timestamp: now,
      });
      if (!notificationEnabled) {
        await cancelPendingGuardianNotifications(patientId);
      }
    }

    guardian.consentAuditLog.push({ action: 'DETAILS_UPDATED', timestamp: now });
    await guardian.save();

    return res.status(200).json({
      success: true,
      message: 'Guardian details updated.',
      data: { guardian },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/guardian/consent
 */
async function updateGuardianConsent(req, res, next) {
  try {
    const patientId = req.user.sub;
    const parsed = consentUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid consent payload.',
      });
    }

    const guardian = await Guardian.findOne({ patient: patientId });
    if (!guardian) {
      return res.status(404).json({
        success: false,
        message: 'Please add a guardian before updating consent.',
      });
    }

    const now = new Date();
    const { consentGiven, notificationEnabled } = parsed.data;

    if (consentGiven) {
      guardian.consentGiven = true;
      guardian.consentTimestamp = now;
      guardian.consentRevokedAt = null;
      guardian.notificationEnabled =
        notificationEnabled !== undefined ? notificationEnabled : true;
      guardian.consentAuditLog.push({
        action: 'CONSENT_GIVEN',
        timestamp: now,
        note: 'Patient granted consent for guardian notifications',
      });
    } else {
      guardian.consentGiven = false;
      guardian.notificationEnabled = false;
      guardian.consentRevokedAt = now;
      guardian.consentAuditLog.push({
        action: 'CONSENT_REVOKED',
        timestamp: now,
        note: 'Patient revoked guardian notification consent',
      });
      await cancelPendingGuardianNotifications(patientId);
    }

    await guardian.save();

    return res.status(200).json({
      success: true,
      message: consentGiven
        ? 'Guardian notification consent granted.'
        : 'Guardian notification consent revoked.',
      data: { guardian },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/patient/guardian
 */
async function removeGuardian(req, res, next) {
  try {
    const patientId = req.user.sub;
    const deleted = await Guardian.findOneAndDelete({ patient: patientId });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'No guardian record found.',
      });
    }

    await cancelPendingGuardianNotifications(patientId);

    return res.status(200).json({
      success: true,
      message: 'Guardian removed and pending notifications cancelled.',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/guardian-notifications
 */
async function getGuardianNotifications(req, res, next) {
  try {
    const patientId = req.user.sub;
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '20', 10)));

    const [notifications, total] = await Promise.all([
      GuardianNotification.find({ patient: patientId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      GuardianNotification.countDocuments({ patient: patientId }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        notifications,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function cancelPendingGuardianNotifications(patientId) {
  await GuardianNotification.updateMany(
    {
      patient: patientId,
      notificationStatus: { $in: ['PENDING', 'FAILED'] },
    },
    {
      notificationStatus: 'CANCELLED',
      failureReason: 'Guardian consent revoked or guardian removed',
    }
  );
}

module.exports = {
  getGuardian,
  createOrSetGuardian,
  updateGuardian,
  updateGuardianConsent,
  removeGuardian,
  getGuardianNotifications,
};
