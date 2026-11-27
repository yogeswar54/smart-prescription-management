const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const storageService = require('../src/services/storageService');
const { generateSecureStorageKey } = require('../src/utils/fileSecurity');

test('Prescription Document Storage & Retrieval Integration', async (t) => {
  const testPatientId = 'patient_integration_test_user';
  let uploadedKey = null;
  let testPrescriptionObj = null;

  await t.test('storageService uploads file buffer to private disk storage', async () => {
    const dummyPdfBuffer = Buffer.from('%PDF-1.4 sample prescription text content');
    const uploadResult = await storageService.uploadFile({
      buffer: dummyPdfBuffer,
      originalname: 'doctor_dr_sharma.pdf',
      mimetype: 'application/pdf',
      size: dummyPdfBuffer.length,
      patientId: testPatientId,
      extension: '.pdf',
    });

    assert.ok(uploadResult.storageKey);
    assert.equal(uploadResult.storageProvider, 'local');
    assert.equal(uploadResult.mimeType, 'application/pdf');
    assert.equal(uploadResult.fileExtension, '.pdf');
    assert.ok(fs.existsSync(uploadResult.fileStorageReference));

    uploadedKey = uploadResult.storageKey;
    testPrescriptionObj = {
      storageKey: uploadResult.storageKey,
      storageProvider: 'local',
      fileStorageReference: uploadResult.fileStorageReference,
      mimeType: uploadResult.mimeType,
      originalFileName: 'doctor_dr_sharma.pdf',
      fileSize: uploadResult.fileSize,
      fileExtension: uploadResult.fileExtension,
    };
  });

  await t.test('storageService streams private file for authenticated reader', async () => {
    assert.ok(testPrescriptionObj);
    const fileAccess = await storageService.getPrivateFileStream(testPrescriptionObj);
    assert.ok(fileAccess.stream);
    assert.equal(fileAccess.mimeType, 'application/pdf');
    assert.equal(fileAccess.originalFileName, 'doctor_dr_sharma.pdf');

    // Read stream to verify data integrity
    const chunks = [];
    for await (const chunk of fileAccess.stream) {
      chunks.push(chunk);
    }
    const retrievedBuffer = Buffer.concat(chunks);
    assert.ok(retrievedBuffer.toString().startsWith('%PDF-1.4'));
  });

  await t.test('storageService safely unlinks file on deletion or rollback', async () => {
    assert.ok(testPrescriptionObj);
    const filePath = testPrescriptionObj.fileStorageReference;
    assert.equal(fs.existsSync(filePath), true);

    await storageService.deleteFile(testPrescriptionObj);
    assert.equal(fs.existsSync(filePath), false);
  });

  await t.test('storageService handles deletion of non-existent file gracefully without crashing', async () => {
    const ghostPrescription = {
      storageProvider: 'local',
      fileStorageReference: path.join(__dirname, '../../uploads/prescriptions/ghost_file.pdf'),
    };
    // Should not throw
    await storageService.deleteFile(ghostPrescription);
  });
});
