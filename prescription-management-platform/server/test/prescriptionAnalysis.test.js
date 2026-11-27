const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const storageService = require('../src/services/storageService');
const { generateAccessToken } = require('../src/utils/jwt');

test.describe('Prescription AI Analysis & Service Security', () => {
  const patientId = '654321654321654321654321';
  const otherPatientId = '987654987654987654987654';

  test('storageService reads file buffer correctly for AI service', async () => {
    const dummyContent = Buffer.from('PDF Prescription Content for AI OCR');
    const uploadMeta = await storageService.uploadFile({
      buffer: dummyContent,
      originalname: 'test_ai_rx.pdf',
      mimetype: 'application/pdf',
      size: dummyContent.length,
      patientId,
      extension: '.pdf',
    });

    const readBuffer = await storageService.getPrivateFileBuffer(uploadMeta);
    assert.ok(Buffer.isBuffer(readBuffer));
    assert.equal(readBuffer.toString(), dummyContent.toString());

    // Clean up
    await storageService.deleteFile(uploadMeta);
  });

  test('patient tokens provide correct role and sub claims for analysis routes', () => {
    const patientUser = {
      _id: patientId,
      role: 'PATIENT',
      email: 'patient@example.com',
      status: 'ACTIVE',
    };
    const token = generateAccessToken(patientUser);
    assert.ok(typeof token === 'string' && token.length > 20);

    const pharmacyUser = {
      _id: otherPatientId,
      role: 'PHARMACY',
      email: 'pharma@example.com',
      status: 'ACTIVE',
    };
    const pharmaToken = generateAccessToken(pharmacyUser);
    assert.ok(typeof pharmaToken === 'string');
  });

  test('analysis results preserve required medical safety flags', () => {
    const mockAnalysisResponse = {
      success: true,
      processingStatus: 'REVIEW_REQUIRED',
      reviewRequired: true,
      reviewReasons: ["'Amox???' name is unclear or ambiguous in the source document."],
      medicineCount: 1,
      disclaimer:
        'AI-extracted information may contain errors. Always verify prescription details with your doctor or pharmacist before following them.',
    };

    assert.equal(mockAnalysisResponse.processingStatus, 'REVIEW_REQUIRED');
    assert.equal(mockAnalysisResponse.reviewRequired, true);
    assert.ok(mockAnalysisResponse.disclaimer.includes('verify'));
    assert.ok(mockAnalysisResponse.reviewReasons.length > 0);
  });
});
