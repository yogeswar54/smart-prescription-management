const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MedicationSchedule, SCHEDULE_STATUSES } = require('../src/models/MedicationSchedule');
const { MedicationReminder, NOTIFICATION_STATUSES } = require('../src/models/MedicationReminder');
const InAppNotification = require('../src/models/InAppNotification');
const {
  parseFrequency,
  parseDuration,
  getVerifiedValue,
  validateMedicineEligibility,
} = require('../src/services/schedulingService');
const {
  isValidTimezone,
  localDateTimeToUtc,
  getLocalDayBoundsUtc,
} = require('../src/utils/timezone');
const { NotificationService } = require('../src/services/notificationService');

test.describe('Phase 7 Medication Scheduling, Reminders & Timezones', () => {
  const patientId = new mongoose.Types.ObjectId();
  const prescriptionId = new mongoose.Types.ObjectId();
  const verificationId = new mongoose.Types.ObjectId();

  test('parseFrequency parses standard clinical frequencies accurately', () => {
    assert.deepEqual(parseFrequency('Once daily'), { timesPerDay: 1, label: 'Once daily' });
    assert.deepEqual(parseFrequency('Twice daily'), { timesPerDay: 2, label: 'Twice daily' });
    assert.deepEqual(parseFrequency('TID'), { timesPerDay: 3, label: 'Three times daily' });
    assert.deepEqual(parseFrequency('Every 6 hours'), { timesPerDay: 4, label: 'Every 6 hours' });
    assert.deepEqual(parseFrequency('At bedtime'), { timesPerDay: 1, label: 'At bedtime' });
    assert.equal(parseFrequency('Take when needed for pain'), null);
  });

  test('parseDuration parses days, weeks, and months', () => {
    assert.deepEqual(parseDuration('5 days'), { days: 5, label: '5 days' });
    assert.deepEqual(parseDuration('2 weeks'), { days: 14, label: '2 weeks' });
    assert.deepEqual(parseDuration('1 month'), { days: 30, label: '1 month' });
    assert.equal(parseDuration(''), null);
  });

  test('validateMedicineEligibility accepts confirmed/corrected fields and rejects unclear or missing fields', () => {
    const validMed = {
      medicineName: { status: 'CONFIRMED', originalValue: 'Amoxicillin' },
      dosage: { status: 'CORRECTED', originalValue: '1 tab', correctedValue: '1 capsule' },
      frequency: { status: 'CONFIRMED', originalValue: 'Twice daily' },
    };
    const validRes = validateMedicineEligibility(validMed);
    assert.equal(validRes.isEligible, true);
    assert.equal(validRes.issues.length, 0);
    assert.equal(getVerifiedValue(validMed.dosage), '1 capsule');

    const unclearMed = {
      medicineName: { status: 'CONFIRMED', originalValue: 'Metformin' },
      dosage: { status: 'UNCLEAR', originalValue: '???' },
      frequency: { status: 'NOT_FOUND', originalValue: '' },
    };
    const unclearRes = validateMedicineEligibility(unclearMed);
    assert.equal(unclearRes.isEligible, false);
    assert.ok(unclearRes.issues.length >= 2);
  });

  test('MedicationSchedule validates statuses and HH:MM reminder times', async () => {
    for (const status of SCHEDULE_STATUSES) {
      const sched = new MedicationSchedule({
        patient: patientId,
        prescription: prescriptionId,
        prescriptionVerification: verificationId,
        medicineIndex: 0,
        medicineName: 'Paracetamol',
        prescribedDosage: '1 tablet',
        frequency: 'Twice daily',
        startDate: new Date(),
        patientReminderTimes: ['08:00', '20:00'],
        status,
      });
      await sched.validate();
    }

    const invalidTimeSched = new MedicationSchedule({
      patient: patientId,
      prescription: prescriptionId,
      prescriptionVerification: verificationId,
      medicineIndex: 0,
      medicineName: 'Paracetamol',
      prescribedDosage: '1 tablet',
      frequency: 'Twice daily',
      startDate: new Date(),
      patientReminderTimes: ['25:99'], // invalid HH:MM
    });

    await assert.rejects(() => invalidTimeSched.validate(), /Reminder times must be in HH:MM/);
  });

  test('MedicationReminder generates deterministic idempotency keys and validates statuses', async () => {
    const schedId = new mongoose.Types.ObjectId();
    const fireTime = new Date('2026-12-01T08:00:00.000Z');

    const key1 = MedicationReminder.generateIdempotencyKey(schedId, fireTime);
    const key2 = MedicationReminder.generateIdempotencyKey(schedId, fireTime);
    const key3 = MedicationReminder.generateIdempotencyKey(schedId, new Date('2026-12-01T20:00:00.000Z'));

    assert.equal(key1, key2);
    assert.notEqual(key1, key3);

    for (const notificationStatus of NOTIFICATION_STATUSES) {
      const rem = new MedicationReminder({
        patient: patientId,
        schedule: schedId,
        prescription: prescriptionId,
        medicineName: 'Amoxicillin',
        scheduledAt: fireTime,
        notificationStatus,
        idempotencyKey: `${key1}_${notificationStatus}`,
      });
      await rem.validate();
    }
  });

  test('Timezone utilities convert local wall-clock times accurately including DST', () => {
    assert.equal(isValidTimezone('Asia/Kolkata'), true);
    assert.equal(isValidTimezone('America/New_York'), true);
    assert.equal(isValidTimezone('Invalid/Zone'), false);

    // IST is UTC+5:30 -> 08:00 IST = 02:30 UTC
    const istUtc = localDateTimeToUtc('2026-12-01', '08:00', 'Asia/Kolkata');
    assert.equal(istUtc.toISOString(), '2026-12-01T02:30:00.000Z');

    // America/New_York winter (EST = UTC-5) -> 08:00 EST = 13:00 UTC
    const estUtc = localDateTimeToUtc('2026-01-15', '08:00', 'America/New_York');
    assert.equal(estUtc.toISOString(), '2026-01-15T13:00:00.000Z');

    // America/New_York summer (EDT = UTC-4) -> 08:00 EDT = 12:00 UTC
    const edtUtc = localDateTimeToUtc('2026-07-15', '08:00', 'America/New_York');
    assert.equal(edtUtc.toISOString(), '2026-07-15T12:00:00.000Z');

    // Day bounds span 24 hours in Asia/Kolkata
    const bounds = getLocalDayBoundsUtc(new Date('2026-12-01T10:00:00.000Z'), 'Asia/Kolkata');
    assert.equal(bounds.localDate, '2026-12-01');
    assert.equal(bounds.endUtc.getTime() - bounds.startUtc.getTime(), 24 * 60 * 60 * 1000);
  });

  test('InAppNotification uses generic privacy-safe title & message and NotificationService dispatches via provider', async () => {
    const notif = new InAppNotification({
      patient: patientId,
      title: 'Medication Reminder',
      message: 'You have a scheduled medication reminder. Open the application to view details.',
      detailedInfo: {
        medicineName: 'Amoxicillin',
        strength: '500 mg',
        dosage: '1 capsule',
        scheduledTime: '08:00 AM',
      },
    });
    await notif.validate();
    assert.equal(notif.title.includes('Amoxicillin'), false);
    assert.equal(notif.message.includes('Amoxicillin'), false);

    // Custom mock provider test
    const svc = new NotificationService();
    let capturedPayload = null;
    svc.registerProvider({
      name: 'mock_channel',
      async send(reminder) {
        capturedPayload = reminder;
        return { provider: 'mock_channel', status: 'SENT' };
      },
    });

    const results = await svc.dispatchReminder({
      medicineName: 'Paracetamol',
      notificationChannels: ['mock_channel'],
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].provider, 'mock_channel');
    assert.equal(capturedPayload.medicineName, 'Paracetamol');
  });
});
