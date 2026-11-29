const mongoose = require('mongoose');
const { z } = require('zod');
const { MedicationSchedule } = require('../models/MedicationSchedule');
const { MedicationReminder } = require('../models/MedicationReminder');
const { MedicationAdherence } = require('../models/MedicationAdherence');
const InAppNotification = require('../models/InAppNotification');
const {
  generateScheduleFromVerification,
  generateRemindersForSchedule,
} = require('../services/schedulingService');
const {
  isValidTimezone,
  getLocalDayBoundsUtc,
  localDateTimeToUtc,
} = require('../utils/timezone');

const generateScheduleSchema = z.object({
  startDate: z.string({ required_error: 'Start date is required.' }).min(1),
  timezone: z.string().optional().default('Asia/Kolkata'),
});

const updateScheduleSchema = z.object({
  patientReminderTimes: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Times must be in HH:MM 24-hour format.'))
    .optional(),
  timezone: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().nullable().optional(),
});

/**
 * Phase 7 — Medication Schedule & Reminder Controllers
 *
 * All endpoints enforce:
 * - JWT authentication (via middleware)
 * - PATIENT role check (via middleware)
 * - Patient ownership verification (req.user.sub === record.patient)
 */

/**
 * POST /api/v1/patient/prescriptions/:id/medication-schedules/generate
 * Generate draft schedules from a verified prescription.
 */
async function generateSchedules(req, res, next) {
  try {
    const patientId = req.user.sub;
    const prescriptionId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(prescriptionId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid prescription identifier format.',
      });
    }

    const parsed = generateScheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid request payload.',
      });
    }

    const { startDate, timezone } = parsed.data;
    if (timezone && !isValidTimezone(timezone)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid IANA timezone identifier.',
      });
    }

    const parsedStart = new Date(startDate);
    if (isNaN(parsedStart.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid start date format.',
      });
    }

    const result = await generateScheduleFromVerification(
      prescriptionId,
      patientId,
      parsedStart,
      timezone || 'Asia/Kolkata'
    );

    return res.status(201).json({
      success: true,
      message: `Generated ${result.createdSchedules.length} draft schedule(s).`,
      data: {
        schedules: result.createdSchedules,
        ineligibleMedicines: result.ineligibleMedicines,
        existingScheduleCount: result.existingScheduleCount,
        prescriptionTitle: result.prescriptionTitle,
      },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-schedules
 * List all medication schedules for the authenticated patient.
 */
async function getMySchedules(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { status, prescriptionId } = req.query;

    const filter = { patient: patientId };
    if (status) filter.status = status;
    if (prescriptionId) filter.prescription = prescriptionId;

    const schedules = await MedicationSchedule.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: {
        schedules,
        total: schedules.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-schedules/:id
 * Get a single schedule with ownership check.
 */
async function getScheduleById(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule identifier format.',
      });
    }

    const schedule = await MedicationSchedule.findById(id).lean();

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Medication schedule not found.',
      });
    }

    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: this schedule does not belong to you.',
      });
    }

    // Also fetch associated reminders count
    const reminderStats = await MedicationReminder.aggregate([
      { $match: { schedule: schedule._id } },
      {
        $group: {
          _id: '$notificationStatus',
          count: { $sum: 1 },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      data: {
        schedule,
        reminderStats: reminderStats.reduce((acc, s) => {
          acc[s._id] = s.count;
          return acc;
        }, {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/medication-schedules/:id
 * Update permitted fields (reminder times, timezone) without changing prescription data.
 */
async function updateSchedule(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule identifier format.',
      });
    }

    const parsed = updateScheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid update payload.',
      });
    }

    const { patientReminderTimes, timezone, startDate, endDate } = parsed.data;
    if (timezone && !isValidTimezone(timezone)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid IANA timezone identifier.',
      });
    }

    const schedule = await MedicationSchedule.findById(id);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Medication schedule not found.',
      });
    }

    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden.',
      });
    }

    // Only DRAFT and PENDING_CONFIRMATION schedules can be fully edited
    const editableStatuses = ['DRAFT', 'PENDING_CONFIRMATION'];
    if (!editableStatuses.includes(schedule.status)) {
      // Active schedules can only update reminder times (and timezone)
      if (schedule.status === 'ACTIVE') {
        if (patientReminderTimes !== undefined) {
          if (patientReminderTimes.length === 0) {
            return res.status(400).json({
              success: false,
              message: 'Active schedules must have at least one reminder time.',
            });
          }
          schedule.patientReminderTimes = [...new Set(patientReminderTimes)].sort();
        }
        if (timezone) schedule.timezone = timezone;
        await schedule.save();

        // Cancel old future pending reminders and regenerate so stale reminders never fire
        await MedicationReminder.updateMany(
          {
            schedule: schedule._id,
            notificationStatus: 'PENDING',
            scheduledAt: { $gt: new Date() },
          },
          { notificationStatus: 'CANCELLED' }
        );
        const regenerated = await generateRemindersForSchedule(schedule);

        return res.status(200).json({
          success: true,
          message: `Reminder times updated (${regenerated} reminder(s) scheduled). Note: This changes your personal notification preferences, not the doctor's prescription.`,
          data: { schedule },
        });
      }
      return res.status(400).json({
        success: false,
        message: `Cannot edit a schedule with status "${schedule.status}".`,
      });
    }

    const nextStart = startDate ? new Date(startDate) : schedule.startDate;
    const nextEnd = endDate !== undefined ? (endDate ? new Date(endDate) : null) : schedule.endDate;
    if (nextEnd && nextStart && nextEnd < nextStart) {
      return res.status(400).json({
        success: false,
        message: 'End date cannot be earlier than start date.',
      });
    }

    if (patientReminderTimes !== undefined) {
      schedule.patientReminderTimes = [...new Set(patientReminderTimes)].sort();
    }
    if (timezone) schedule.timezone = timezone;
    if (startDate) schedule.startDate = nextStart;
    if (endDate !== undefined) schedule.endDate = nextEnd;

    // Move to PENDING_CONFIRMATION if reminder times are set
    if (
      schedule.patientReminderTimes.length > 0 &&
      schedule.status === 'DRAFT'
    ) {
      schedule.status = 'PENDING_CONFIRMATION';
    }

    await schedule.save();

    return res.status(200).json({
      success: true,
      message: 'Schedule updated successfully.',
      data: { schedule },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-schedules/:id/confirm
 * Confirm a schedule, activate it, and generate reminder records.
 */
async function confirmSchedule(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule identifier format.',
      });
    }

    const schedule = await MedicationSchedule.findById(id);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Medication schedule not found.',
      });
    }

    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden.',
      });
    }

    const confirmableStatuses = ['DRAFT', 'PENDING_CONFIRMATION'];
    if (!confirmableStatuses.includes(schedule.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm a schedule with status "${schedule.status}".`,
      });
    }

    if (!schedule.patientReminderTimes || schedule.patientReminderTimes.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please set reminder times before confirming the schedule.',
      });
    }

    // Activate the schedule
    schedule.status = 'ACTIVE';
    schedule.patientConfirmedAt = new Date();
    await schedule.save();

    // Generate persistent reminder records
    const reminderCount = await generateRemindersForSchedule(schedule);

    return res.status(200).json({
      success: true,
      message: `Schedule confirmed and ${reminderCount} reminder(s) generated.`,
      data: {
        schedule,
        remindersGenerated: reminderCount,
      },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-schedules/:id/pause
 */
async function pauseSchedule(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    const schedule = await MedicationSchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found.' });
    }
    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }
    if (schedule.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: `Only ACTIVE schedules can be paused. Current status: "${schedule.status}".`,
      });
    }

    schedule.status = 'PAUSED';
    schedule.pausedAt = new Date();
    await schedule.save();

    // Cancel future pending reminders
    const cancelled = await MedicationReminder.updateMany(
      {
        schedule: schedule._id,
        notificationStatus: 'PENDING',
        scheduledAt: { $gt: new Date() },
      },
      { notificationStatus: 'CANCELLED' }
    );

    return res.status(200).json({
      success: true,
      message: `Schedule paused. ${cancelled.modifiedCount} pending reminder(s) cancelled.`,
      data: { schedule },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-schedules/:id/resume
 */
async function resumeSchedule(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    const schedule = await MedicationSchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found.' });
    }
    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }
    if (schedule.status !== 'PAUSED') {
      return res.status(400).json({
        success: false,
        message: `Only PAUSED schedules can be resumed. Current status: "${schedule.status}".`,
      });
    }

    // Check if the schedule is still within its date range
    if (schedule.endDate && new Date() > new Date(schedule.endDate)) {
      schedule.status = 'COMPLETED';
      schedule.completedAt = new Date();
      await schedule.save();
      return res.status(400).json({
        success: false,
        message: 'Schedule end date has passed. It has been marked as COMPLETED.',
      });
    }

    schedule.status = 'ACTIVE';
    schedule.pausedAt = null;
    await schedule.save();

    // Re-generate future reminders
    const reminderCount = await generateRemindersForSchedule(schedule);

    return res.status(200).json({
      success: true,
      message: `Schedule resumed. ${reminderCount} reminder(s) re-generated.`,
      data: { schedule },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-schedules/:id/cancel
 */
async function cancelSchedule(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    const schedule = await MedicationSchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found.' });
    }
    if (schedule.patient.toString() !== patientId) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    const cancellableStatuses = ['DRAFT', 'PENDING_CONFIRMATION', 'ACTIVE', 'PAUSED'];
    if (!cancellableStatuses.includes(schedule.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a schedule with status "${schedule.status}".`,
      });
    }

    schedule.status = 'CANCELLED';
    schedule.cancelledAt = new Date();
    await schedule.save();

    // Cancel all future pending reminders
    const cancelled = await MedicationReminder.updateMany(
      {
        schedule: schedule._id,
        notificationStatus: { $in: ['PENDING', 'PROCESSING'] },
      },
      { notificationStatus: 'CANCELLED' }
    );

    return res.status(200).json({
      success: true,
      message: `Schedule cancelled. ${cancelled.modifiedCount} reminder(s) cancelled.`,
      data: { schedule },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-reminders/today
 * Returns reminders for the current patient-local day (or specified date/range).
 */
async function getTodaysReminders(req, res, next) {
  try {
    const patientId = req.user.sub;
    const tz = isValidTimezone(req.query.timezone) ? req.query.timezone : 'Asia/Kolkata';
    const { date, startDate, endDate } = req.query;

    let queryStart;
    let queryEnd;
    let localDateLabel;

    if (startDate && endDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      queryStart = localDateTimeToUtc(startDate, '00:00', tz);
      const [ey, em, ed] = endDate.split('-').map(Number);
      const nextDay = new Date(Date.UTC(ey, em - 1, ed + 1)).toISOString().split('T')[0];
      queryEnd = localDateTimeToUtc(nextDay, '00:00', tz);
      localDateLabel = `${startDate} to ${endDate}`;
    } else if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      queryStart = localDateTimeToUtc(date, '00:00', tz);
      const [y, m, d] = date.split('-').map(Number);
      const nextDay = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().split('T')[0];
      queryEnd = localDateTimeToUtc(nextDay, '00:00', tz);
      localDateLabel = date;
    } else {
      const bounds = getLocalDayBoundsUtc(new Date(), tz);
      queryStart = bounds.startUtc;
      queryEnd = bounds.endUtc;
      localDateLabel = bounds.localDate;
    }

    const reminders = await MedicationReminder.find({
      patient: patientId,
      scheduledAt: { $gte: queryStart, $lt: queryEnd },
    })
      .sort({ scheduledAt: 1 })
      .lean();

    // Attach Phase 8 adherence state for each reminder
    const reminderIds = reminders.map((r) => r._id);
    const adherenceRecords = await MedicationAdherence.find({
      reminder: { $in: reminderIds },
    }).lean();
    const adherenceMap = new Map(
      adherenceRecords.map((a) => [a.reminder.toString(), a])
    );

    const enrichedReminders = reminders.map((r) => {
      const adh = adherenceMap.get(r._id.toString());
      return {
        ...r,
        adherenceId: adh?._id || null,
        adherenceStatus: adh?.status || 'PENDING',
        actualTakenAt: adh?.actualTakenAt || null,
        skippedAt: adh?.skippedAt || null,
        skippedReason: adh?.skippedReason || '',
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        reminders: enrichedReminders,
        total: enrichedReminders.length,
        date: localDateLabel,
        timezone: tz,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/notifications
 * Returns in-app notifications for the authenticated patient.
 */
async function getNotifications(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { unreadOnly, limit = 20 } = req.query;

    const filter = { patient: patientId };
    if (unreadOnly === 'true') filter.isRead = false;

    const notifications = await InAppNotification.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit, 10))
      .lean();

    const unreadCount = await InAppNotification.countDocuments({
      patient: patientId,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
        total: notifications.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/patient/notifications/:id/read
 * Mark a notification as read.
 */
async function markNotificationRead(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    const notification = await InAppNotification.findOneAndUpdate(
      { _id: id, patient: patientId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { notification },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  generateSchedules,
  getMySchedules,
  getScheduleById,
  updateSchedule,
  confirmSchedule,
  pauseSchedule,
  resumeSchedule,
  cancelSchedule,
  getTodaysReminders,
  getNotifications,
  markNotificationRead,
};
