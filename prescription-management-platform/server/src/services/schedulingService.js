const Prescription = require('../models/Prescription');
const PrescriptionVerification = require('../models/PrescriptionVerification');
const { MedicationSchedule } = require('../models/MedicationSchedule');
const { MedicationReminder } = require('../models/MedicationReminder');
const { MedicationAdherence } = require('../models/MedicationAdherence');
const {
  isValidTimezone,
  getLocalDateString,
  localDateTimeToUtc,
} = require('../utils/timezone');

/**
 * Phase 7 — Medication Scheduling Service
 *
 * Core logic for generating, validating, and managing medication schedules.
 * Uses ONLY patient-verified prescription data (Phase 6).
 *
 * Safety rules:
 * - Never generate schedules from unverified OCR output.
 * - Never guess missing dosage, frequency, or timing.
 * - Never modify the prescribed medicine or dosage.
 * - Distinguish patient-selected reminder times from doctor instructions.
 */

/** Fields that make a medicine ineligible for automatic scheduling */
const INELIGIBLE_STATUSES = [
  'UNCLEAR',
  'NOT_FOUND',
  'REQUIRES_DOCTOR_CLARIFICATION',
];

/**
 * Parse a frequency string into the number of daily doses.
 * Returns { timesPerDay, label } or null if unparsable.
 */
function parseFrequency(frequencyStr) {
  if (!frequencyStr) return null;
  const f = frequencyStr.toLowerCase().trim();

  // Common patterns
  if (/once\s*daily|once\s*a\s*day|od|qd|1\s*time/i.test(f)) {
    return { timesPerDay: 1, label: 'Once daily' };
  }
  if (/twice\s*daily|twice\s*a\s*day|bid|bd|2\s*times/i.test(f)) {
    return { timesPerDay: 2, label: 'Twice daily' };
  }
  if (/three\s*times|thrice|tid|tds|3\s*times/i.test(f)) {
    return { timesPerDay: 3, label: 'Three times daily' };
  }
  if (/four\s*times|qid|qds|4\s*times/i.test(f)) {
    return { timesPerDay: 4, label: 'Four times daily' };
  }
  if (/every\s*(\d+)\s*hours?/i.test(f)) {
    const match = f.match(/every\s*(\d+)\s*hours?/i);
    const hours = parseInt(match[1], 10);
    if (hours > 0 && hours <= 24) {
      const times = Math.floor(24 / hours);
      return { timesPerDay: times, label: `Every ${hours} hours` };
    }
  }
  if (/at\s*bedtime|hs|nocte/i.test(f)) {
    return { timesPerDay: 1, label: 'At bedtime' };
  }
  if (/morning|am\b/i.test(f) && !/evening|pm\b/i.test(f)) {
    return { timesPerDay: 1, label: 'Once in the morning' };
  }

  // Fallback: try extracting a digit
  const digitMatch = f.match(/(\d+)\s*times/);
  if (digitMatch) {
    const times = parseInt(digitMatch[1], 10);
    if (times >= 1 && times <= 6) {
      return { timesPerDay: times, label: `${times} times daily` };
    }
  }

  return null;
}

/**
 * Parse a duration string into the number of days.
 * Returns { days, label } or null if unparsable/unspecified.
 */
function parseDuration(durationStr) {
  if (!durationStr) return null;
  const d = durationStr.toLowerCase().trim();

  const dayMatch = d.match(/(\d+)\s*days?/i);
  if (dayMatch) {
    return { days: parseInt(dayMatch[1], 10), label: `${dayMatch[1]} days` };
  }
  const weekMatch = d.match(/(\d+)\s*weeks?/i);
  if (weekMatch) {
    const weeks = parseInt(weekMatch[1], 10);
    return { days: weeks * 7, label: `${weeks} week${weeks > 1 ? 's' : ''}` };
  }
  const monthMatch = d.match(/(\d+)\s*months?/i);
  if (monthMatch) {
    const months = parseInt(monthMatch[1], 10);
    return { days: months * 30, label: `${months} month${months > 1 ? 's' : ''}` };
  }

  return null;
}

/**
 * Get the effective value for a verified field.
 * Uses correctedValue if the patient corrected it, otherwise originalValue.
 */
function getVerifiedValue(fieldReview) {
  if (!fieldReview) return '';
  if (fieldReview.status === 'CORRECTED' && fieldReview.correctedValue) {
    return fieldReview.correctedValue;
  }
  return fieldReview.originalValue || '';
}

/**
 * Validate whether a medicine from a verified prescription is eligible
 * for schedule generation.
 */
function validateMedicineEligibility(medicineReview) {
  const issues = [];

  const nameStatus = medicineReview.medicineName?.status;
  const dosageStatus = medicineReview.dosage?.status;
  const frequencyStatus = medicineReview.frequency?.status;

  // Medicine name must be confirmed or corrected
  if (INELIGIBLE_STATUSES.includes(nameStatus)) {
    issues.push('Medicine name is unclear or requires doctor clarification.');
  }
  if (!getVerifiedValue(medicineReview.medicineName)) {
    issues.push('Medicine name is missing.');
  }

  // Dosage must be available and unambiguous
  if (INELIGIBLE_STATUSES.includes(dosageStatus)) {
    issues.push('Dosage is unclear or requires doctor clarification.');
  }
  if (!getVerifiedValue(medicineReview.dosage)) {
    issues.push('Dosage information is missing.');
  }

  // Frequency must be available and parseable
  if (INELIGIBLE_STATUSES.includes(frequencyStatus)) {
    issues.push('Frequency is unclear or requires doctor clarification.');
  }
  const freqValue = getVerifiedValue(medicineReview.frequency);
  if (!freqValue) {
    issues.push('Frequency information is missing.');
  } else {
    const parsed = parseFrequency(freqValue);
    if (!parsed) {
      issues.push(`Frequency "${freqValue}" could not be parsed. Please select reminder times manually.`);
    }
  }

  return {
    isEligible: issues.length === 0,
    issues,
  };
}

/**
 * Generate a proposed schedule for all eligible medicines from a verified prescription.
 */
async function generateScheduleFromVerification(
  prescriptionId,
  patientId,
  startDate,
  timezone = 'Asia/Kolkata'
) {
  // 1. Load prescription and verify ownership
  const prescription = await Prescription.findById(prescriptionId).lean();
  if (!prescription) {
    throw { status: 404, message: 'Prescription not found.' };
  }
  if (prescription.patient.toString() !== patientId) {
    throw { status: 403, message: 'Access forbidden: prescription does not belong to you.' };
  }

  // 2. Load verification — must be VERIFIED_BY_PATIENT
  const verification = await PrescriptionVerification.findOne({
    prescription: prescriptionId,
    patient: patientId,
  }).lean();

  if (!verification) {
    throw {
      status: 400,
      message: 'Prescription has not been verified. Complete Phase 6 verification first.',
    };
  }

  const allowedStatuses = ['VERIFIED_BY_PATIENT'];
  if (!allowedStatuses.includes(verification.verificationStatus)) {
    throw {
      status: 400,
      message: `Prescription verification status is "${verification.verificationStatus}". Only fully verified prescriptions can generate medication schedules.`,
    };
  }

  // 3. Check for existing active/pending schedules to prevent duplicates
  const existingSchedules = await MedicationSchedule.find({
    prescription: prescriptionId,
    patient: patientId,
    status: { $in: ['DRAFT', 'PENDING_CONFIRMATION', 'ACTIVE'] },
  }).lean();

  const existingMedicineIndexes = new Set(
    existingSchedules.map((s) => s.medicineIndex)
  );

  // 4. Validate and generate schedule proposals per medicine
  const schedules = [];
  const ineligibleMedicines = [];

  for (const medReview of verification.medicineReviews || []) {
    const idx = medReview.medicineIndex;

    // Skip if schedule already exists for this medicine
    if (existingMedicineIndexes.has(idx)) {
      continue;
    }

    const eligibility = validateMedicineEligibility(medReview);

    if (!eligibility.isEligible) {
      ineligibleMedicines.push({
        medicineIndex: idx,
        medicineName: getVerifiedValue(medReview.medicineName),
        issues: eligibility.issues,
      });
      continue;
    }

    const medicineName = getVerifiedValue(medReview.medicineName);
    const strength = getVerifiedValue(medReview.strength);
    const dosage = getVerifiedValue(medReview.dosage);
    const frequency = getVerifiedValue(medReview.frequency);
    const duration = getVerifiedValue(medReview.duration);
    const route = getVerifiedValue(medReview.route);
    const timing = getVerifiedValue(medReview.timing);
    const instructions = getVerifiedValue(medReview.instructions);

    const parsedFreq = parseFrequency(frequency);
    const parsedDuration = parseDuration(duration);

    // Calculate end date from start date + duration
    const scheduleStartDate = new Date(startDate);
    let scheduleEndDate = null;
    if (parsedDuration && parsedDuration.days > 0) {
      scheduleEndDate = new Date(scheduleStartDate);
      scheduleEndDate.setDate(scheduleEndDate.getDate() + parsedDuration.days);
    }

    // Check for timing gaps (frequency parsed but no specific times from doctor)
    const hasTimingGaps = !timing || timing.trim() === '';
    const timingGapReasons = [];
    if (hasTimingGaps && parsedFreq) {
      timingGapReasons.push(
        `Prescription says "${frequency}" but does not specify exact clock times. Please select your preferred reminder times.`
      );
    }

    const schedule = new MedicationSchedule({
      patient: patientId,
      prescription: prescriptionId,
      prescriptionVerification: verification._id,
      medicineIndex: idx,
      medicineName,
      strength,
      prescribedDosage: dosage,
      frequency,
      duration: duration || '',
      route: route || 'Oral',
      originalTimingInstructions: timing || '',
      patientReminderTimes: [], // Patient must set these
      startDate: scheduleStartDate,
      endDate: scheduleEndDate,
      timezone,
      additionalInstructions: instructions || '',
      status: 'DRAFT',
      hasTimingGaps,
      timingGapReasons,
    });

    await schedule.save();
    schedules.push(schedule);
  }

  return {
    createdSchedules: schedules,
    ineligibleMedicines,
    existingScheduleCount: existingSchedules.length,
    prescriptionTitle: prescription.title,
  };
}

/**
 * Generate reminder records for a confirmed schedule.
 * Creates one reminder per dose per day for the schedule duration.
 */
async function generateRemindersForSchedule(schedule) {
  if (schedule.status !== 'ACTIVE') {
    throw { status: 400, message: 'Reminders can only be generated for ACTIVE schedules.' };
  }

  if (!schedule.patientReminderTimes || schedule.patientReminderTimes.length === 0) {
    throw { status: 400, message: 'No reminder times configured. Please set reminder times first.' };
  }

  const startDate = new Date(schedule.startDate);
  const endDate = schedule.endDate ? new Date(schedule.endDate) : null;
  const tz = isValidTimezone(schedule.timezone) ? schedule.timezone : 'Asia/Kolkata';

  // If no end date, generate reminders for 30 days max
  const maxDays = 30;
  const effectiveEnd = endDate || new Date(startDate.getTime() + maxDays * 24 * 60 * 60 * 1000);

  const now = new Date();
  const reminders = [];

  // Iterate each calendar day in the patient's local timezone
  const startLocalStr = getLocalDateString(startDate, tz);
  const endLocalStr = getLocalDateString(effectiveEnd, tz);
  let [curY, curM, curD] = startLocalStr.split('-').map(Number);

  // Safety cap of 365 days
  for (let dayCount = 0; dayCount < 365; dayCount++) {
    const dayDateObj = new Date(Date.UTC(curY, curM - 1, curD + dayCount));
    const currentLocalStr = dayDateObj.toISOString().split('T')[0];
    if (currentLocalStr > endLocalStr) {
      break;
    }

    for (const timeStr of schedule.patientReminderTimes) {
      const scheduledAt = localDateTimeToUtc(currentLocalStr, timeStr, tz);

      // Skip reminders in the past
      if (scheduledAt < now) {
        continue;
      }

      // Skip reminders beyond the schedule end
      if (endDate && scheduledAt > endDate) {
        continue;
      }

      const idempotencyKey = MedicationReminder.generateIdempotencyKey(
        schedule._id,
        scheduledAt
      );

      reminders.push({
        patient: schedule.patient,
        schedule: schedule._id,
        prescription: schedule.prescription,
        medicineName: schedule.medicineName,
        strength: schedule.strength,
        prescribedDosage: schedule.prescribedDosage,
        additionalInstructions: schedule.additionalInstructions,
        scheduledAt,
        timezone: tz,
        notificationStatus: 'PENDING',
        idempotencyKey,
      });
    }
  }

  // Bulk insert with ordered:false to skip duplicates silently
  if (reminders.length > 0) {
    try {
      const inserted = await MedicationReminder.insertMany(reminders, { ordered: false });
      const adherenceDocs = inserted.map((rem) => ({
        patient: rem.patient,
        schedule: rem.schedule,
        reminder: rem._id,
        prescription: rem.prescription,
        medicineIndex: schedule.medicineIndex || 0,
        medicineName: rem.medicineName,
        strength: rem.strength || '',
        prescribedDosage: rem.prescribedDosage || '',
        scheduledAt: rem.scheduledAt,
        status: 'PENDING',
        patientTimezone: rem.timezone || tz,
        statusUpdatedAt: new Date(),
        statusHistory: [
          { status: 'PENDING', changedAt: new Date(), note: 'Initial scheduled dose' },
        ],
      }));
      if (adherenceDocs.length > 0) {
        await MedicationAdherence.insertMany(adherenceDocs, { ordered: false }).catch(() => {});
      }
    } catch (err) {
      // E11000 duplicate key errors are expected and safe to ignore
      if (err.code !== 11000 && !err.writeErrors) {
        throw err;
      }
    }
  }

  return reminders.length;
}

module.exports = {
  parseFrequency,
  parseDuration,
  getVerifiedValue,
  validateMedicineEligibility,
  generateScheduleFromVerification,
  generateRemindersForSchedule,
};
