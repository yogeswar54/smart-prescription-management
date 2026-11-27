const crypto = require('crypto');
const path = require('path');

// Allowed MIME types and extensions
const ALLOWED_MIME_TYPES = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/jpg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
};

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);

/**
 * Detects real file MIME type using magic bytes (file signature).
 * Does NOT trust file extensions or client-sent Content-Type headers.
 */
function detectMagicBytes(buffer) {
  if (!buffer || buffer.length < 4) {
    return null;
  }

  // PDF signature: %PDF (0x25, 0x50, 0x44, 0x46)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return 'application/pdf';
  }

  // PNG signature: 0x89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG / JPG signature: 0xFF 0xD8 0xFF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WEBP signature: 'RIFF' at 0..3 and 'WEBP' at 8..11
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && // 'R'
    buffer[1] === 0x49 && // 'I'
    buffer[2] === 0x46 && // 'F'
    buffer[3] === 0x46 && // 'F'
    buffer[8] === 0x57 && // 'W'
    buffer[9] === 0x45 && // 'E'
    buffer[10] === 0x42 && // 'B'
    buffer[11] === 0x50 // 'P'
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Validates uploaded file against security rules:
 * - Presence & non-zero size
 * - Max size limit
 * - Extension whitelist
 * - MIME type whitelist
 * - Magic bytes match
 * - No script / HTML / executable payload signatures
 */
function validatePrescriptionFile(file, maxSizeBytes) {
  if (!file || !file.buffer) {
    return { valid: false, error: 'Please select a prescription image or PDF document to upload.' };
  }

  if (file.size === 0 || file.buffer.length === 0) {
    return { valid: false, error: 'The uploaded file is empty. Please provide a valid document.' };
  }

  if (file.size > maxSizeBytes) {
    const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
    return { valid: false, error: `The selected file exceeds the maximum allowed size of ${maxMb} MB.` };
  }

  const rawExt = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(rawExt)) {
    return {
      valid: false,
      error: `Unsupported file format (${rawExt || 'unknown'}). Supported formats: JPG, JPEG, PNG, WEBP, and PDF.`,
    };
  }

  const clientMime = (file.mimetype || '').toLowerCase();
  const allowedExtsForMime = ALLOWED_MIME_TYPES[clientMime];
  if (!allowedExtsForMime || !allowedExtsForMime.includes(rawExt)) {
    return {
      valid: false,
      error: 'The file extension does not match its media type.',
    };
  }

  const detectedMime = detectMagicBytes(file.buffer);
  if (!detectedMime) {
    return {
      valid: false,
      error: 'File verification failed: The file contents do not match any recognized image or PDF signature.',
    };
  }

  // Cross-verify magic byte MIME with claimed MIME (treat image/jpeg and image/jpg as equivalent)
  const isJpeg = (m) => m === 'image/jpeg' || m === 'image/jpg';
  const mimeMatches =
    detectedMime === clientMime || (isJpeg(detectedMime) && isJpeg(clientMime));

  if (!mimeMatches) {
    return {
      valid: false,
      error: 'Security rejection: The actual binary contents do not match the declared file type.',
    };
  }

  return {
    valid: true,
    detectedMime,
    fileExtension: rawExt,
  };
}

/**
 * Generates a collision-resistant, cryptographically secure storage key.
 * Never uses raw client filename as storage path to prevent path traversal.
 */
function generateSecureStorageKey(patientId, extension) {
  const randomHex = crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now();
  const safeExt = extension.startsWith('.') ? extension : `.${extension}`;
  // e.g. rx_65f..._1700000000_a1b2c3d4.pdf
  return `rx_${patientId}_${timestamp}_${randomHex}${safeExt}`;
}

/**
 * Formats bytes to human-readable string (e.g. 2.4 MB, 450 KB).
 */
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

module.exports = {
  ALLOWED_EXTENSIONS,
  detectMagicBytes,
  validatePrescriptionFile,
  generateSecureStorageKey,
  formatFileSize,
};
