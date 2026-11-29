const { MedicationAdherence } = require('../models/MedicationAdherence');
const { MedicationReminder } = require('../models/MedicationReminder');
const { GuardianNotification } = require('../models/GuardianNotification');
const { getAdherenceConfig } = require('../config/adherenceConfig');

/**
 * Phase 8 — Medication Adherence Service
 *
 * Core logic for recording patient medication intake (TAKEN / SKIPPED),
 * detecting MISSED doses after the configured grace period, and calculating
 * adherence statistics without conflating PENDING with MISSED.
 */

/**
 * Ensure an adherence record exists for a given MedicationReminder (idempotent).
 */
async function ensureAdherenceRecordForReminder(reminder) {
  const existing = await MedicationAdherence.findOne({ reminder: reminder._id });
  if (existing) return existing;

  try {
    const doc = await MedicationAdherence.create({
      patient: reminder.patient,
      schedule: reminder.schedule,
      reminder: reminder._id,
      prescription: reminder.prescription,
      medicineName: reminder.medicineName,
      strength: reminder.strength || '',
      prescribedDosage: reminder.prescribedDosage || '',
      scheduledAt: reminder.scheduledAt,
      status: 'PENDING',
      patientTimezone: reminder.timezone || 'Asia/Kolkata',
      statusUpdatedAt: new Date(),
      statusHistory: [
        {
          status: 'PENDING',
          changedAt: new Date(),
          note: 'Scheduled medication reminder',
        },
      ],
    });
    return doc;
  } catch (err) {
    if (err.code === 11000) {
      return MedicationAdherence.findOne({ reminder: reminder._id });
    }
    throw err;
  }
}

/**
 * Mark a scheduled reminder as TAKEN by the owning patient.
 * Prevents duplicate submissions or silent overwrites.
 */
async function markReminderTaken(reminderId, patientId, takenAt = new Date()) {
  const reminder = await MedicationReminder.findById(reminderId);
  if (!reminder) {
    throw { status: 404, message: 'Medication reminder not found.' };
  }
  if (reminder.patient.toString() !== patientId) {
    throw { status: 403, message: 'Access forbidden: reminder does not belong to you.' };
  }

  let adherence = await ensureAdherenceRecordForReminder(reminder);

  // Prevent duplicate or silent overwrite of already recorded final statuses
  if (adherence.status === 'TAKEN') {
    throw {
      status: 409,
      message: 'This medication reminder has already been marked as TAKEN.',
    };
  }
  if (adherence.status === 'SKIPPED') {
    throw {
      status: 409,
      message: 'This medication reminder was already marked as SKIPPED and cannot be silently overwritten.',
    };
  }

  const confirmationTime = new Date(takenAt);
  adherence.status = 'TAKEN';
  adherence.actualTakenAt = confirmationTime;
  adherence.statusUpdatedAt = confirmationTime;
  adherence.statusHistory.push({
    status: 'TAKEN',
    changedAt: confirmationTime,
    note: 'Confirmed taken by patient',
  });
  await adherence.save();

  // Cancel any pending guardian escalation notifications for this reminder
  await GuardianNotification.updateMany(
    {
      reminder: reminder._id,
      notificationStatus: 'PENDING',
    },
    {
      notificationStatus: 'CANCELLED',
      failureReason: 'Patient confirmed medication as TAKEN',
    }
  );

  return adherence;
}

/**
 * Mark a scheduled reminder as SKIPPED by the owning patient.
 * Does NOT trigger any emergency alert.
 */
async function markReminderSkipped(reminderId, patientId, skippedReason = '') {
  const reminder = await MedicationReminder.findById(reminderId);
  if (!reminder) {
    throw { status: 404, message: 'Medication reminder not found.' };
  }
  if (reminder.patient.toString() !== patientId) {
    throw { status: 403, message: 'Access forbidden: reminder does not belong to you.' };
  }

  let adherence = await ensureAdherenceRecordForReminder(reminder);

  if (adherence.status === 'SKIPPED') {
    throw {
      status: 409,
      message: 'This medication reminder has already been marked as SKIPPED.',
    };
  }
  if (adherence.status === 'TAKEN') {
    throw {
      status: 409,
      message: 'This medication reminder was already marked as TAKEN and cannot be silently overwritten.',
    };
  }

  const now = new Date();
  const cleanReason = typeof skippedReason === 'string' ? skippedReason.trim().slice(0, 300) : '';

  adherence.status = 'SKIPPED';
  adherence.skippedAt = now;
  adherence.skippedReason = cleanReason;
  adherence.statusUpdatedAt = now;
  adherence.statusHistory.push({
    status: 'SKIPPED',
    changedAt: now,
    note: cleanReason ? `Skipped by patient: ${cleanReason}` : 'Skipped by patient',
  });
  await adherence.save();

  // Cancel any pending guardian escalation notifications for this reminder
  await GuardianNotification.updateMany(
    {
      reminder: reminder._id,
      notificationStatus: 'PENDING',
    },
    {
      notificationStatus: 'CANCELLED',
      failureReason: 'Patient marked medication as SKIPPED',
    }
  );

  return adherence;
}

/**
 * Calculate adherence summary metrics from adherence records.
 *
 * Formula:
 * - Excludes future or still-PENDING doses from the completed-dose denominator.
 * - completedTotal = taken + skipped + missed
 * - adherencePercentage = completedTotal > 0 ? Math.round((taken / completedTotal) * 100) : 0
 * - PENDING doses are never counted as MISSED.
 */
function calculateAdherenceSummary(records = []) {
  let taken = 0;
  let skipped = 0;
  let missed = 0;
  let pending = 0;

  for (const r of records) {
    if (r.status === 'TAKEN') taken++;
    else if (r.status === 'SKIPPED') skipped++;
    else if (r.status === 'MISSED') missed++;
    else pending++;
  }

  const totalScheduled = records.length;
  const completedTotal = taken + skipped + missed;
  const adherencePercentage =
    completedTotal > 0 ? Math.round((taken / completedTotal) * 100) : 0;

  return {
    totalScheduled,
    taken,
    skipped,
    missed,
    pending,
    completedTotal,
    adherencePercentage,
  };
}

/**
 * Automatically detect and mark unconfirmed reminders as MISSED
 * ONLY after the configured grace period has elapsed.
 * Never overwrites TAKEN or SKIPPED records.
 */
async function processMissedAdherence(now = new Date()) {
  const { gracePeriodMinutes } = getAdherenceConfig();
  const cutoff = new Date(now.getTime() - gracePeriodMinutes * 60 * 1000);

  // Find PENDING adherence records past the grace period
  const overdueRecords = await MedicationAdherence.find({
    status: 'PENDING',
    scheduledAt: { $lte: cutoff },
  })
    .limit(100)
    .exec();

  let markedCount = 0;

  for (const record of overdueRecords) {
    const updated = await MedicationAdherence.findOneAndUpdate(
      {
        _id: record._id,
        status: 'PENDING', // Atomic guard: never overwrite TAKEN or SKIPPED
      },
      {
        $set: {
          status: 'MISSED',
          missedMarkedAt: now,
          statusUpdatedAt: now,
        },
        $push: {
          statusHistory: {
            status: 'MISSED',
            changedAt: now,
            note: `Unconfirmed after ${gracePeriodMinutes}-minute grace period`,
          },
        },
      },
      { new: true }
    );

    if (updated) {
      markedCount++;
    }
  }

  return markedCount;
}

module.exports = {
  ensureAdherenceRecordForReminder,
  markReminderTaken,
  markReminderSkipped,
  calculateAdherenceSummary,
  processMissedAdherence,
};
