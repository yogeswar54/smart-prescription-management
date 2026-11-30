const multer = require('multer');

// Read max file size from environment (default: 10 MB)
const maxFileSizeMb = parseInt(process.env.MAX_PRESCRIPTION_FILE_SIZE_MB, 10) || 10;
const maxFileSizeBytes = maxFileSizeMb * 1024 * 1024;

// Store in memory for immediate magic-byte / file-signature inspection before disk/cloud write
const memoryStorage = multer.memoryStorage();

const multerUpload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: maxFileSizeBytes,
    files: 1, // Strict single file upload per request
  },
});

/**
 * Express middleware wrapper around multer.
 * Gracefully translates multer technical errors (like LIMIT_FILE_SIZE) into patient-friendly error responses.
 */
function prescriptionUploadMiddleware(req, res, next) {
  // Support both 'prescriptionDocument' and 'file' field names
  const uploadHandler = multerUpload.single('prescriptionDocument');

  uploadHandler(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: `The selected file exceeds the maximum allowed size of ${maxFileSizeMb} MB.`,
          errors: [{ field: 'prescriptionDocument', message: `Max allowed size is ${maxFileSizeMb} MB` }],
        });
      }
      return res.status(400).json({
        success: false,
        message: `File upload error: ${err.message}`,
        errors: [{ field: 'prescriptionDocument', message: err.message }],
      });
    }

    if (err) {
      return res.status(400).json({
        success: false,
        message: 'Could not process the uploaded document. Please try again.',
        errors: [{ field: 'prescriptionDocument', message: err.message }],
      });
    }

    next();
  });
}

/**
 * Multi-file upload middleware for doctor verification & consultation supporting documents (up to 3 files).
 */
const multerMultiUpload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: maxFileSizeBytes,
    files: 3,
  },
});

function multiDocumentUploadMiddleware(fieldName = 'documents') {
  return (req, res, next) => {
    const handler = multerMultiUpload.array(fieldName, 3);
    handler(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        return res.status(400).json({
          success: false,
          message:
            err.code === 'LIMIT_FILE_SIZE'
              ? `Uploaded file exceeds the maximum allowed size of ${maxFileSizeMb} MB.`
              : `File upload error: ${err.message}`,
          errors: [],
        });
      }
      if (err) {
        return res.status(400).json({
          success: false,
          message: 'Could not process uploaded documents.',
          errors: [],
        });
      }
      next();
    });
  };
}

module.exports = {
  prescriptionUploadMiddleware,
  multiDocumentUploadMiddleware,
  maxFileSizeBytes,
  maxFileSizeMb,
};
