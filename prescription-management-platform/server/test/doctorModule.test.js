const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { User, ROLES, ACCOUNT_STATUSES } = require('../src/models/User');
const { DoctorProfile, DOCTOR_APPROVAL_STATUSES } = require('../src/models/DoctorProfile');
const { DoctorAvailability } = require('../src/models/DoctorAvailability');
const { Consultation, CONSULTATION_STATUSES } = require('../src/models/Consultation');
const Prescription = require('../src/models/Prescription');
const { doctorRegisterSchema } = require('../src/utils/validation');
const { authorizeRoles, checkAccountStatus } = require('../src/middleware/auth');

test.describe('Phase 10 Doctor Module, Consultations & Prescriptions', () => {
  const doctorId = new mongoose.Types.ObjectId();
  const patientId = new mongoose.Types.ObjectId();
  const consultationId = new mongoose.Types.ObjectId();

  test('User model includes DOCTOR role and REJECTED accountStatus', async () => {
    assert.ok(ROLES.includes('DOCTOR'));
    assert.ok(ACCOUNT_STATUSES.includes('REJECTED'));

    const docUser = new User({
      name: 'Dr. Kavitha Rao',
      email: 'kavitha@clinic.org',
      passwordHash: 'hashed',
      role: 'DOCTOR',
      accountStatus: 'PENDING_APPROVAL',
    });
    await docUser.validate();
  });

  test('doctorRegisterSchema validates required professional and personal fields', () => {
    const valid = doctorRegisterSchema.safeParse({
      name: 'Dr. Arjun Verma',
      email: 'arjun@hospital.org',
      phone: '+919876543210',
      password: 'Password123',
      confirmPassword: 'Password123',
      medicalRegistrationNumber: 'MCI-2021-8899',
      qualification: 'MBBS, MD',
      specialization: 'General Medicine',
      yearsOfExperience: 7,
      hospitalName: 'Apollo Care',
      hospitalAddress: '10 Jubilee Hills, Hyderabad',
      supportedConsultationModes: ['IN_PERSON', 'CHAT'],
    });
    assert.equal(valid.success, true);

    const missingReg = doctorRegisterSchema.safeParse({
      name: 'Dr. Arjun Verma',
      email: 'arjun@hospital.org',
      phone: '+919876543210',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(missingReg.success, false);
  });

  test('DoctorProfile and DoctorAvailability validate statuses and time slots', async () => {
    for (const approvalStatus of DOCTOR_APPROVAL_STATUSES) {
      const profile = new DoctorProfile({
        user: doctorId,
        medicalRegistrationNumber: `REG-${approvalStatus}`,
        qualification: 'MBBS',
        specialization: 'Cardiology',
        yearsOfExperience: 5,
        hospitalName: 'Care Hospital',
        hospitalAddress: '123 Main Road',
        approvalStatus,
      });
      await profile.validate();
    }

    const avail = new DoctorAvailability({
      doctor: doctorId,
      weeklySlots: [{ dayOfWeek: 1, startTime: '09:00', endTime: '12:00', slotDurationMinutes: 30 }],
    });
    await avail.validate();

    const badAvail = new DoctorAvailability({
      doctor: doctorId,
      weeklySlots: [{ dayOfWeek: 1, startTime: '25:00', endTime: '12:00' }],
    });
    await assert.rejects(() => badAvail.validate());
  });

  test('Consultation validates statuses and defaults consentToSharePrescriptions to false', async () => {
    for (const status of CONSULTATION_STATUSES) {
      const c = new Consultation({
        patient: patientId,
        doctor: doctorId,
        symptoms: 'Persistent fever and mild cough for 3 days',
        status,
      });
      await c.validate();
      assert.equal(c.consentToSharePrescriptions, false);
    }
  });

  test('Prescription supports DOCTOR_ISSUED provenance without requiring an uploaded file', async () => {
    const rx = new Prescription({
      patient: patientId,
      title: 'Consultation Prescription',
      doctorName: 'Dr. Kavitha Rao',
      sourceType: 'DOCTOR_ISSUED',
      issuedByDoctor: doctorId,
      consultation: consultationId,
      doctorApprovalStatus: 'DOCTOR_ISSUED',
      storageProvider: 'none',
      processingStatus: 'EXTRACTION_COMPLETED',
      medicineCount: 1,
      extractedMedicines: [
        {
          index: 0,
          medicineName: { value: 'Paracetamol', status: 'EXTRACTED', confidence: 1.0 },
          strength: { value: '500 mg', status: 'EXTRACTED', confidence: 1.0 },
          dosage: { value: '1 tablet', status: 'EXTRACTED', confidence: 1.0 },
          frequency: { value: 'Twice daily', status: 'EXTRACTED', confidence: 1.0 },
        },
      ],
    });
    await rx.validate();
    assert.equal(rx.sourceType, 'DOCTOR_ISSUED');
    assert.equal(rx.issuedByDoctor.toString(), doctorId.toString());
  });

  test('RBAC & checkAccountStatus restrict PENDING_APPROVAL, REJECTED, and SUSPENDED doctors and block cross-role access', () => {
    for (const blockedStatus of ['PENDING_APPROVAL', 'REJECTED', 'SUSPENDED']) {
      let statusCode = null;
      let nextCalled = false;
      checkAccountStatus(
        { user: { sub: doctorId.toString(), role: 'DOCTOR', accountStatus: blockedStatus } },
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
    }

    // Approved ACTIVE doctor is blocked from PATIENT & ADMIN routes
    const patientGuard = authorizeRoles('PATIENT');
    let patientCode = null;
    patientGuard(
      { user: { sub: doctorId.toString(), role: 'DOCTOR', accountStatus: 'ACTIVE' } },
      {
        status(code) {
          patientCode = code;
          return { json() {} };
        },
      },
      () => {}
    );
    assert.equal(patientCode, 403);

    // Approved ACTIVE doctor is allowed on DOCTOR route
    const doctorGuard = authorizeRoles('DOCTOR');
    let allowed = false;
    doctorGuard(
      { user: { sub: doctorId.toString(), role: 'DOCTOR', accountStatus: 'ACTIVE' } },
      { status() { return { json() {} }; } },
      () => {
        allowed = true;
      }
    );
    assert.equal(allowed, true);
  });
});
