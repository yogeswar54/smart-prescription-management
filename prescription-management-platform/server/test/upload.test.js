const test = require('node:test');
const assert = require('node:assert/strict');
const {
  detectMagicBytes,
  validatePrescriptionFile,
  generateSecureStorageKey,
  formatFileSize,
} = require('../src/utils/fileSecurity');

test('Prescription File Security & Magic-Byte Validation', async (t) => {
  // Test PDF magic bytes (%PDF)
  await t.test('detects valid PDF header correctly', () => {
    const pdfBuffer = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    assert.equal(detectMagicBytes(pdfBuffer), 'application/pdf');
  });

  // Test PNG magic bytes
  await t.test('detects valid PNG header correctly', () => {
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    assert.equal(detectMagicBytes(pngBuffer), 'image/png');
  });

  // Test JPEG magic bytes (FF D8 FF)
  await t.test('detects valid JPEG header correctly', () => {
    const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    assert.equal(detectMagicBytes(jpegBuffer), 'image/jpeg');
  });

  // Test WEBP magic bytes (RIFF....WEBP)
  await t.test('detects valid WEBP header correctly', () => {
    const webpBuffer = Buffer.from([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x00, 0x00, 0x00, 0x00, // length
      0x57, 0x45, 0x42, 0x50, // WEBP
    ]);
    assert.equal(detectMagicBytes(webpBuffer), 'image/webp');
  });

  // Rejection of invalid/corrupted bytes
  await t.test('returns null for arbitrary text or executable bytes', () => {
    const txtBuffer = Buffer.from('Hello world this is not a document');
    assert.equal(detectMagicBytes(txtBuffer), null);

    const exeBuffer = Buffer.from([0x4d, 0x5a, 0x90, 0x00]); // MZ DOS/PE
    assert.equal(detectMagicBytes(exeBuffer), null);

    const emptyBuffer = Buffer.alloc(0);
    assert.equal(detectMagicBytes(emptyBuffer), null);
  });

  // validatePrescriptionFile integration tests
  await t.test('accepts valid PDF file within size limits', () => {
    const file = {
      originalname: 'doctor_prescription.pdf',
      mimetype: 'application/pdf',
      size: 1024,
      buffer: Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x35]),
    };
    const res = validatePrescriptionFile(file, 10 * 1024 * 1024);
    assert.equal(res.valid, true);
    assert.equal(res.detectedMime, 'application/pdf');
    assert.equal(res.fileExtension, '.pdf');
  });

  await t.test('rejects spoofed file where extension is .jpg but content is plain text', () => {
    const spoofedFile = {
      originalname: 'malicious.jpg',
      mimetype: 'image/jpeg',
      size: 100,
      buffer: Buffer.from('<script>alert("xss")</script>'),
    };
    const res = validatePrescriptionFile(spoofedFile, 10 * 1024 * 1024);
    assert.equal(res.valid, false);
    assert.match(res.error, /verification failed|not match/i);
  });

  await t.test('rejects empty file', () => {
    const emptyFile = {
      originalname: 'empty.pdf',
      mimetype: 'application/pdf',
      size: 0,
      buffer: Buffer.alloc(0),
    };
    const res = validatePrescriptionFile(emptyFile, 10 * 1024 * 1024);
    assert.equal(res.valid, false);
    assert.match(res.error, /empty/i);
  });

  await t.test('rejects oversized file exceeding configured limit', () => {
    const bigFile = {
      originalname: 'large.pdf',
      mimetype: 'application/pdf',
      size: 12 * 1024 * 1024,
      buffer: Buffer.from([0x25, 0x50, 0x44, 0x46]),
    };
    const res = validatePrescriptionFile(bigFile, 10 * 1024 * 1024);
    assert.equal(res.valid, false);
    assert.match(res.error, /exceeds/i);
  });

  await t.test('rejects disallowed file extensions (e.g., .exe, .html)', () => {
    const badExtFile = {
      originalname: 'script.exe',
      mimetype: 'application/octet-stream',
      size: 500,
      buffer: Buffer.from([0x4d, 0x5a]),
    };
    const res = validatePrescriptionFile(badExtFile, 10 * 1024 * 1024);
    assert.equal(res.valid, false);
    assert.match(res.error, /unsupported/i);
  });

  // Storage key safety & sanitization test
  await t.test('generates secure storage key without path traversal characters', () => {
    const key = generateSecureStorageKey('patient123', '.pdf');
    assert.ok(key.startsWith('rx_patient123_'));
    assert.ok(key.endsWith('.pdf'));
    assert.equal(key.includes('..'), false);
    assert.equal(key.includes('/'), false);
    assert.equal(key.includes('\\'), false);
  });

  // File size format test
  await t.test('formats file sizes accurately', () => {
    assert.equal(formatFileSize(1024), '1 KB');
    assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
  });
});
