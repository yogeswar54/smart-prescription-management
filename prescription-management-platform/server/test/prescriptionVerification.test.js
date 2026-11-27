const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const PrescriptionVerification = require('../src/models/PrescriptionVerification');
const PrescriptionExplanation = require('../src/models/PrescriptionExplanation');
const { generateAccessToken } = require('../src/utils/jwt');

test.describe('Phase 6 Prescription Verification & Multilingual Explanations', () => {
  const patientId = new mongoose.Types.ObjectId();
  const prescriptionId = new mongoose.Types.ObjectId();

  test('PrescriptionVerification validates allowed verification statuses', () => {
    const validStatuses = [
      'NOT_STARTED',
      'IN_PROGRESS',
      'NEEDS_CLARIFICATION',
      'VERIFIED_BY_PATIENT',
      'REQUIRES_REVIEW',
    ];

    validStatuses.forEach((status) => {
      const doc = new PrescriptionVerification({
        prescription: prescriptionId,
        patient: patientId,
        verificationStatus: status,
      });
      const err = doc.validateSync();
      assert.equal(err, undefined);
    });
  });

  test('PrescriptionVerification preserves original values when corrected', () => {
    const verification = new PrescriptionVerification({
      prescription: prescriptionId,
      patient: patientId,
      verificationStatus: 'IN_PROGRESS',
      medicineReviews: [
        {
          medicineIndex: 0,
          medicineName: {
            status: 'CORRECTED',
            originalValue: 'Amoxil 500',
            correctedValue: 'Amoxicillin 500 mg',
            reason: 'Doctor handwriting says Amoxicillin 500 mg',
            reviewedAt: new Date(),
          },
          strength: {
            status: 'CONFIRMED',
            originalValue: '500 mg',
            correctedValue: null,
            reviewedAt: new Date(),
          },
          overallMedicineStatus: 'CORRECTED',
        },
      ],
    });

    assert.equal(verification.medicineReviews[0].medicineName.originalValue, 'Amoxil 500');
    assert.equal(verification.medicineReviews[0].medicineName.correctedValue, 'Amoxicillin 500 mg');
    assert.equal(verification.medicineReviews[0].medicineName.status, 'CORRECTED');
  });

  test('PrescriptionExplanation validates supported 6 Indian languages', () => {
    const supported = ['en', 'te', 'hi', 'ta', 'kn', 'ml'];

    supported.forEach((lang) => {
      const exp = new PrescriptionExplanation({
        prescription: prescriptionId,
        patient: patientId,
        language: lang,
        languageName: 'Test',
        summaryText: 'Summary',
        medicineExplanations: [
          {
            medicineName: 'Amoxicillin',
            strength: '500 mg',
            simpleExplanation: 'Take after food.',
          },
        ],
      });
      const err = exp.validateSync();
      assert.equal(err, undefined);
    });

    // Test rejection of unsupported language
    const invalidExp = new PrescriptionExplanation({
      prescription: prescriptionId,
      patient: patientId,
      language: 'fr', // French is not in the 6 Indian languages
      summaryText: 'Summary',
    });
    const err = invalidExp.validateSync();
    assert.ok(err && err.errors && err.errors.language);
  });
});
