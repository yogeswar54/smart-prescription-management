const { MedicationReminder } = require('../models/MedicationReminder');
const notificationService = require('./notificationService');
const {
  ensureAdherenceRecordForReminder,
  processMissedAdherence,
} = require('./adherenceService');
const {
  processFollowUpsAndEscalations,
} = require('./guardianEscalationService');

/**
 * Phase 7 — Reminder Worker Service
 *
 * A periodic database-backed worker that checks for due reminders
 * and delivers notifications. Runs as a setInterval loop inside the
 * Node.js process, but all state is in MongoDB (survives restarts).
 *
 * Key design:
 * - Poll-based: checks every POLL_INTERVAL_MS for PENDING reminders where scheduledAt <= now.
 * - Idempotent: uses idempotencyKey to prevent duplicate sends.
 * - Retries: up to 3 retries with exponential backoff.
 * - Provider abstraction: notificationService handles channel-specific delivery.
 */

const POLL_INTERVAL_MS = parseInt(process.env.REMINDER_POLL_INTERVAL_MS || '60000', 10);
const MAX_RETRIES = 3;
const BATCH_SIZE = 50;

let workerInterval = null;
let isProcessing = false;

/**
 * Process a batch of due reminders.
 */
async function processDueReminders() {
  if (isProcessing) return; // Prevent overlapping runs
  isProcessing = true;

  try {
    const now = new Date();

    // Find PENDING reminders that are due (scheduledAt <= now)
    const dueReminders = await MedicationReminder.find({
      notificationStatus: 'PENDING',
      scheduledAt: { $lte: now },
    })
      .sort({ scheduledAt: 1 })
      .limit(BATCH_SIZE)
      .exec();

    if (dueReminders.length === 0) {
      return;
    }

    console.log(`[ReminderWorker] Found ${dueReminders.length} due reminder(s).`);

    for (const reminder of dueReminders) {
      try {
        // Mark as PROCESSING atomically
        const updated = await MedicationReminder.findOneAndUpdate(
          {
            _id: reminder._id,
            notificationStatus: 'PENDING',
          },
          {
            notificationStatus: 'PROCESSING',
          },
          { new: true }
        );

        if (!updated) {
          // Another worker or retry already picked it up
          continue;
        }

        // Ensure adherence record exists and deliver in-app notification
        await ensureAdherenceRecordForReminder(reminder);
        await deliverInAppNotification(reminder);

        // Mark as SENT
        await MedicationReminder.findByIdAndUpdate(reminder._id, {
          notificationStatus: 'SENT',
          deliveredAt: new Date(),
        });
      } catch (deliveryErr) {
        console.error(
          `[ReminderWorker] Failed to deliver reminder ${reminder._id}:`,
          deliveryErr.message
        );

        const newRetryCount = (reminder.retryCount || 0) + 1;
        const newStatus = newRetryCount >= MAX_RETRIES ? 'FAILED' : 'PENDING';

        await MedicationReminder.findByIdAndUpdate(reminder._id, {
          notificationStatus: newStatus,
          retryCount: newRetryCount,
        });
      }
    }

    // Also process FAILED reminders eligible for retry
    const retryable = await MedicationReminder.find({
      notificationStatus: 'FAILED',
      retryCount: { $lt: MAX_RETRIES },
      scheduledAt: { $lte: now },
    })
      .limit(10)
      .exec();

    for (const reminder of retryable) {
      await MedicationReminder.findByIdAndUpdate(reminder._id, {
        notificationStatus: 'PENDING',
      });
    }

    // Phase 8: Follow-up reminders, guardian escalations, and missed-dose detection
    await processFollowUpsAndEscalations(now);
    await processMissedAdherence(now);
  } catch (err) {
    console.error('[ReminderWorker] Error processing reminders:', err.message);
  } finally {
    isProcessing = false;
  }
}

/**
 * Deliver notification via NotificationService provider abstraction.
 * Privacy: Generic title/message; details only inside authenticated app.
 */
async function deliverInAppNotification(reminder) {
  return notificationService.dispatchReminder(reminder);
}

/**
 * Start the reminder worker polling loop.
 */
function startReminderWorker() {
  if (workerInterval) {
    console.warn('[ReminderWorker] Worker already running.');
    return;
  }

  console.log(
    `[ReminderWorker] Starting. Poll interval: ${POLL_INTERVAL_MS}ms (${POLL_INTERVAL_MS / 1000}s)`
  );

  // Run immediately on start, then at intervals
  processDueReminders();
  workerInterval = setInterval(processDueReminders, POLL_INTERVAL_MS);
}

/**
 * Stop the reminder worker.
 */
function stopReminderWorker() {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
    console.log('[ReminderWorker] Stopped.');
  }
}

module.exports = {
  startReminderWorker,
  stopReminderWorker,
  processDueReminders,
  deliverInAppNotification,
};
