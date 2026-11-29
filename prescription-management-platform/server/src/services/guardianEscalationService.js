const { Guardian } = require('../models/Guardian');
const { GuardianNotification } = require('../models/GuardianNotification');
const { MedicationReminder } = require('../models/MedicationReminder');
const { MedicationAdherence } = require('../models/MedicationAdherence');
const { getAdherenceConfig } = require('../config/adherenceConfig');
const notificationService = require('./notificationService');

/**
 * Phase 8 — Automated Guardian Follow-up & Escalation Service
 *
 * Safety & Consent Guarantees:
 * - Never sends a guardian notification without active notificationEnabled + consentGiven + no consentRevokedAt.
 * - Never escalates if adherence is already TAKEN or SKIPPED.
 * - Never sends duplicate notifications for the same reminder (idempotencyKey).
 * - Never exposes sensitive medicine names or prescription details in guardian messages.
 * - Never claims the patient is in danger or needs emergency assistance.
 */

const GENERIC_GUARDIAN_MESSAGE =
  'Medication follow-up: The scheduled medication reminder for the patient has not been confirmed. Please check with them.';

/**
 * Pure safety gate verifying ALL conditions before guardian escalation.
 */
function canEscalateToGuardian(guardian, reminder, adherence, config = getAdherenceConfig()) {
  if (!guardian) return { allowed: false, reason: 'No guardian configured' };
  if (!guardian.notificationEnabled) return { allowed: false, reason: 'Guardian notifications disabled' };
  if (!guardian.consentGiven || guardian.consentRevokedAt) {
    return { allowed: false, reason: 'Guardian consent not active' };
  }
  if (!guardian.guardianPhone && !guardian.guardianEmail) {
    return { allowed: false, reason: 'No guardian contact details' };
  }
  if (
    guardian.preferredNotificationChannel === 'EMAIL' &&
    !guardian.guardianEmail
  ) {
    return { allowed: false, reason: 'Guardian email missing for EMAIL channel' };
  }
  if (
    guardian.preferredNotificationChannel === 'SMS' &&
    !guardian.guardianPhone
  ) {
    return { allowed: false, reason: 'Guardian phone missing for SMS channel' };
  }
  if (!reminder || reminder.patient.toString() !== guardian.patient.toString()) {
    return { allowed: false, reason: 'Patient ownership mismatch' };
  }
  if (reminder.guardianEscalated) {
    return { allowed: false, reason: 'Reminder already escalated to guardian' };
  }
  if (adherence && ['TAKEN', 'SKIPPED'].includes(adherence.status)) {
    return { allowed: false, reason: `Adherence already recorded as ${adherence.status}` };
  }
  const attempts = 1 + (reminder.followUpCount || 0);
  if (attempts < config.guardianEscalationThreshold) {
    return { allowed: false, reason: 'Escalation threshold not yet reached' };
  }

  return { allowed: true, reason: 'Eligible for guardian follow-up' };
}

/**
 * Process follow-up reminders and guardian escalations for unconfirmed SENT reminders.
 */
async function processFollowUpsAndEscalations(now = new Date()) {
  const config = getAdherenceConfig();
  const intervalMs = config.followUpIntervalMinutes * 60 * 1000;

  // Find SENT reminders that haven't been escalated to guardian yet
  const candidateReminders = await MedicationReminder.find({
    notificationStatus: 'SENT',
    guardianEscalated: { $ne: true },
    scheduledAt: { $lte: now },
  })
    .limit(50)
    .exec();

  for (const reminder of candidateReminders) {
    const adherence = await MedicationAdherence.findOne({ reminder: reminder._id }).lean();

    // If patient already confirmed TAKEN or SKIPPED, no follow-up or escalation needed
    if (adherence && ['TAKEN', 'SKIPPED'].includes(adherence.status)) {
      continue;
    }

    const lastSentAt = reminder.lastFollowUpAt || reminder.deliveredAt || reminder.scheduledAt;
    const elapsedSinceLastMs = now.getTime() - new Date(lastSentAt).getTime();

    const totalAttempts = 1 + (reminder.followUpCount || 0);

    // 1. Send follow-up reminder if below maxAttempts and interval elapsed
    if (totalAttempts < config.maxReminderAttempts && elapsedSinceLastMs >= intervalMs) {
      await notificationService.dispatchReminder(reminder);
      await MedicationReminder.findByIdAndUpdate(reminder._id, {
        $inc: { followUpCount: 1 },
        $set: { lastFollowUpAt: now },
      });
      continue;
    }

    // 2. Check guardian escalation once threshold is met
    if (totalAttempts >= config.guardianEscalationThreshold && elapsedSinceLastMs >= intervalMs) {
      const guardian = await Guardian.findOne({ patient: reminder.patient });
      const gate = canEscalateToGuardian(guardian, reminder, adherence, config);

      if (!gate.allowed) {
        continue;
      }

      const idempotencyKey = GuardianNotification.generateIdempotencyKey(
        guardian._id,
        reminder._id
      );

      let gNotif;
      try {
        gNotif = await GuardianNotification.create({
          patient: reminder.patient,
          guardian: guardian._id,
          reminder: reminder._id,
          schedule: reminder.schedule,
          notificationReason: 'REPEATED_UNCONFIRMED_REMINDER',
          notificationChannel: guardian.preferredNotificationChannel || 'IN_APP',
          notificationMessage: GENERIC_GUARDIAN_MESSAGE,
          notificationStatus: 'PENDING',
          idempotencyKey,
        });
      } catch (err) {
        // Duplicate idempotencyKey — already created
        if (err.code === 11000) {
          await MedicationReminder.findByIdAndUpdate(reminder._id, {
            guardianEscalated: true,
            guardianEscalatedAt: now,
          });
          continue;
        }
        throw err;
      }

      await attemptGuardianNotificationDelivery(gNotif, guardian, adherence);

      await MedicationReminder.findByIdAndUpdate(reminder._id, {
        guardianEscalated: true,
        guardianEscalatedAt: now,
      });
    }
  }

  // Retry any FAILED guardian notifications (max 3 attempts), respecting consent revocation
  const retryable = await GuardianNotification.find({
    notificationStatus: 'FAILED',
    attemptCount: { $lt: 3 },
  })
    .limit(20)
    .exec();

  for (const gNotif of retryable) {
    const guardian = await Guardian.findById(gNotif.guardian);
    const adherence = await MedicationAdherence.findOne({ reminder: gNotif.reminder }).lean();

    if (
      !guardian ||
      !guardian.notificationEnabled ||
      !guardian.consentGiven ||
      guardian.consentRevokedAt ||
      (adherence && ['TAKEN', 'SKIPPED'].includes(adherence.status))
    ) {
      gNotif.notificationStatus = 'CANCELLED';
      gNotif.failureReason = 'Consent revoked or dose confirmed before retry';
      await gNotif.save();
      continue;
    }

    await attemptGuardianNotificationDelivery(gNotif, guardian, adherence);
  }
}

/**
 * Attempt delivery of a GuardianNotification record and update status/retry count.
 */
async function attemptGuardianNotificationDelivery(gNotif, guardian, adherence = null) {
  // Double-check consent & adherence immediately before dispatch
  if (
    !guardian ||
    !guardian.notificationEnabled ||
    !guardian.consentGiven ||
    guardian.consentRevokedAt ||
    (adherence && ['TAKEN', 'SKIPPED'].includes(adherence.status))
  ) {
    gNotif.notificationStatus = 'CANCELLED';
    gNotif.failureReason = 'Consent inactive or adherence confirmed';
    await gNotif.save();
    return gNotif;
  }

  try {
    await notificationService.dispatchGuardianNotification(gNotif, guardian);
    gNotif.notificationStatus = 'SENT';
    gNotif.sentAt = new Date();
    gNotif.attemptCount = (gNotif.attemptCount || 0) + 1;
    gNotif.failureReason = '';
    await gNotif.save();
  } catch (err) {
    gNotif.attemptCount = (gNotif.attemptCount || 0) + 1;
    gNotif.notificationStatus = 'FAILED';
    gNotif.failureReason = err.message || 'Delivery failed';
    await gNotif.save();
  }

  return gNotif;
}

module.exports = {
  GENERIC_GUARDIAN_MESSAGE,
  canEscalateToGuardian,
  processFollowUpsAndEscalations,
  attemptGuardianNotificationDelivery,
};
