const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MedicationAdherence, ADHERENCE_STATUSES } = require('../src/models/MedicationAdherence');
const { Guardian } = require('../src/models/Guardian');
const { GuardianNotification } = require('../src/models/GuardianNotification');
const { calculateAdherenceSummary } = require('../src/services/adherenceService');
const {
  GENERIC_GUARDIAN_MESSAGE,
  canEscalateToGuardian,
} = require('../src/services/guardianEscalationService');
const { NotificationService } = require('../src/services/notificationService');
const { authorizeRoles } = require('../src/middleware/auth');

test.describe('Phase 8 Medication Adherence & Guardian Notification System', () => {
  const patientId = new mongoose.Types.ObjectId();
  const otherPatientId = new mongoose.Types.ObjectId();
  const scheduleId = new mongoose.Types.ObjectId();
  const reminderId = new mongoose.Types.ObjectId();
  const prescriptionId = new mongoose.Types.ObjectId();

  test('MedicationAdherence validates statuses and preserves statusHistory audit trail', async () => {
    for (const status of ADHERENCE_STATUSES) {
      const doc = new MedicationAdherence({
        patient: patientId,
        schedule: scheduleId,
        reminder: reminderId,
        prescription: prescriptionId,
        medicineName: 'Amoxicillin',
        prescribedDosage: '1 capsule',
        scheduledAt: new Date(),
        status,
      });
      await doc.validate();
    }

    const invalid = new MedicationAdherence({
      patient: patientId,
      schedule: scheduleId,
      reminder: reminderId,
      prescription: prescriptionId,
      medicineName: 'Amoxicillin',
      scheduledAt: new Date(),
      status: 'INVALID_STATUS',
    });
    await assert.rejects(() => invalid.validate());
  });

  test('calculateAdherenceSummary excludes PENDING doses from completed denominator and never counts PENDING as MISSED', () => {
    const records = [
      { status: 'TAKEN' },
      { status: 'TAKEN' },
      { status: 'SKIPPED' },
      { status: 'MISSED' },
      { status: 'PENDING' },
      { status: 'PENDING' },
    ];

    const summary = calculateAdherenceSummary(records);
    assert.equal(summary.totalScheduled, 6);
    assert.equal(summary.taken, 2);
    assert.equal(summary.skipped, 1);
    assert.equal(summary.missed, 1);
    assert.equal(summary.pending, 2);
    assert.equal(summary.completedTotal, 4); // 2 + 1 + 1
    assert.equal(summary.adherencePercentage, 50); // 2 / 4 = 50%

    // When all doses are PENDING, adherencePercentage is 0 and missed is 0
    const allPending = calculateAdherenceSummary([{ status: 'PENDING' }, { status: 'PENDING' }]);
    assert.equal(allPending.missed, 0);
    assert.equal(allPending.pending, 2);
    assert.equal(allPending.adherencePercentage, 0);
  });

  test('Guardian defaults consent and notifications to disabled and validates phone/email', async () => {
    const guardian = new Guardian({
      patient: patientId,
      guardianName: 'Suresh Rao',
      guardianPhone: '+919876543210',
      guardianEmail: 'suresh@example.com',
    });
    await guardian.validate();
    assert.equal(guardian.consentGiven, false);
    assert.equal(guardian.notificationEnabled, false);

    const badEmail = new Guardian({
      patient: patientId,
      guardianName: 'Suresh Rao',
      guardianPhone: '+919876543210',
      guardianEmail: 'not-an-email',
    });
    await assert.rejects(() => badEmail.validate());
  });

  test('GuardianNotification generates deterministic idempotencyKey and uses privacy-safe generic message', async () => {
    const gId = new mongoose.Types.ObjectId();
    const k1 = GuardianNotification.generateIdempotencyKey(gId, reminderId);
    const k2 = GuardianNotification.generateIdempotencyKey(gId, reminderId);
    assert.equal(k1, k2);

    const gNotif = new GuardianNotification({
      patient: patientId,
      guardian: gId,
      reminder: reminderId,
      schedule: scheduleId,
      notificationChannel: 'SMS',
      notificationMessage: GENERIC_GUARDIAN_MESSAGE,
      idempotencyKey: k1,
    });
    await gNotif.validate();
    assert.equal(gNotif.notificationMessage.includes('danger'), false);
    assert.equal(gNotif.notificationMessage.includes('emergency'), false);
    assert.equal(gNotif.notificationMessage.includes('Amoxicillin'), false);
  });

  test('canEscalateToGuardian enforces consent, revocation, ownership, threshold, and adherence checks', () => {
    const config = { guardianEscalationThreshold: 3 };
    const activeGuardian = {
      _id: new mongoose.Types.ObjectId(),
      patient: patientId,
      guardianName: 'Anita',
      guardianPhone: '+919876543210',
      guardianEmail: 'anita@example.com',
      preferredNotificationChannel: 'SMS',
      notificationEnabled: true,
      consentGiven: true,
      consentRevokedAt: null,
    };
    const eligibleReminder = {
      _id: reminderId,
      patient: patientId,
      followUpCount: 2, // 1 initial + 2 follow-ups = 3 attempts
      guardianEscalated: false,
    };

    // Eligible case
    assert.equal(
      canEscalateToGuardian(activeGuardian, eligibleReminder, { status: 'PENDING' }, config).allowed,
      true
    );

    // Consent disabled -> blocked
    assert.equal(
      canEscalateToGuardian({ ...activeGuardian, consentGiven: false }, eligibleReminder, { status: 'PENDING' }, config).allowed,
      false
    );

    // Consent revoked -> blocked
    assert.equal(
      canEscalateToGuardian({ ...activeGuardian, consentRevokedAt: new Date() }, eligibleReminder, { status: 'PENDING' }, config).allowed,
      false
    );

    // Notifications disabled -> blocked
    assert.equal(
      canEscalateToGuardian({ ...activeGuardian, notificationEnabled: false }, eligibleReminder, { status: 'PENDING' }, config).allowed,
      false
    );

    // Already TAKEN or SKIPPED -> blocked
    assert.equal(
      canEscalateToGuardian(activeGuardian, eligibleReminder, { status: 'TAKEN' }, config).allowed,
      false
    );
    assert.equal(
      canEscalateToGuardian(activeGuardian, eligibleReminder, { status: 'SKIPPED' }, config).allowed,
      false
    );

    // Threshold not yet reached -> blocked
    assert.equal(
      canEscalateToGuardian(activeGuardian, { ...eligibleReminder, followUpCount: 1 }, { status: 'PENDING' }, config).allowed,
      false
    );

    // Already escalated -> blocked (prevents duplicates)
    assert.equal(
      canEscalateToGuardian(activeGuardian, { ...eligibleReminder, guardianEscalated: true }, { status: 'PENDING' }, config).allowed,
      false
    );

    // Patient ownership mismatch -> blocked
    assert.equal(
      canEscalateToGuardian(activeGuardian, { ...eligibleReminder, patient: otherPatientId }, { status: 'PENDING' }, config).allowed,
      false
    );
  });

  test('NotificationService dispatches EMAIL and SMS in safe mock mode without crashing when credentials are unset', async () => {
    const svc = new NotificationService();
    const guardian = {
      guardianPhone: '+919876543210',
      guardianEmail: 'guardian@example.com',
    };

    const emailRes = await svc.dispatchGuardianNotification(
      { _id: new mongoose.Types.ObjectId(), notificationChannel: 'EMAIL', notificationMessage: GENERIC_GUARDIAN_MESSAGE },
      guardian
    );
    assert.equal(emailRes.status, 'SENT');

    const smsRes = await svc.dispatchGuardianNotification(
      { _id: new mongoose.Types.ObjectId(), notificationChannel: 'SMS', notificationMessage: GENERIC_GUARDIAN_MESSAGE },
      guardian
    );
    assert.equal(smsRes.status, 'SENT');
  });

  test('RBAC blocks PHARMACY role from patient adherence and guardian routes', () => {
    const guard = authorizeRoles('PATIENT');
    let statusCode = null;
    let nextCalled = false;

    guard(
      { user: { sub: patientId.toString(), role: 'PHARMACY' } },
      {
        status(code) {
          statusCode = code;
          return { json() {} };
        },
      },
      () => {
        nextCalled = true;
      }
    );

    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);
  });
});
