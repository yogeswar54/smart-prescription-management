const fs = require('fs');
const path = require('path');
const { generateSecureStorageKey } = require('../utils/fileSecurity');

// Base directory for private local storage (kept outside any static public folders)
const LOCAL_STORAGE_DIR = path.resolve(__dirname, '../../uploads/prescriptions');

// Ensure storage directory exists synchronously at startup
if (!fs.existsSync(LOCAL_STORAGE_DIR)) {
  fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
}

/**
 * Storage Abstraction Service
 * Supports:
 *   1. 'local' private disk adapter (default for development/offline/testing)
 *   2. 'cloudinary' cloud object storage adapter (configured via environment variables)
 */
class StorageService {
  constructor() {
    this.provider = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

    // Check Cloudinary readiness
    const hasCloudinaryEnv =
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET;

    if (this.provider === 'cloudinary' && !hasCloudinaryEnv) {
      console.warn(
        '[Storage] Notice: STORAGE_PROVIDER=cloudinary specified but credentials missing. Falling back to secure local private storage.'
      );
      this.provider = 'local';
    }
  }

  /**
   * Persists file buffer to configured storage provider.
   * Returns metadata required for Prescription document.
   */
  async uploadFile({ buffer, originalname, mimetype, size, patientId, extension }) {
    const safeKey = generateSecureStorageKey(patientId, extension);

    if (this.provider === 'cloudinary') {
      // Cloudinary private upload branch
      try {
        const cloudinary = require('cloudinary').v2;
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
          api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET,
          secure: true,
        });

        const uploadResult = await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: 'mediscript/prescriptions',
              public_id: safeKey.replace(/\.[^/.]+$/, ''), // remove extension for public_id
              resource_type: mimetype === 'application/pdf' ? 'raw' : 'image',
              type: 'authenticated', // private authenticated access only
            },
            (error, result) => {
              if (error) return reject(error);
              resolve(result);
            }
          );
          uploadStream.end(buffer);
        });

        return {
          storedFileName: safeKey,
          storageKey: safeKey,
          storageProvider: 'cloudinary',
          fileStorageReference: uploadResult.secure_url || uploadResult.url,
          fileSize: size,
          mimeType: mimetype,
          fileExtension: extension,
        };
      } catch (cloudErr) {
        console.warn('[Storage] Cloudinary upload failed. Falling back to local storage:', cloudErr.message);
        // Fallback to local storage if cloud fails
      }
    }

    // Default: Local Private Disk Storage Adapter
    const targetFilePath = path.join(LOCAL_STORAGE_DIR, safeKey);
    await fs.promises.writeFile(targetFilePath, buffer);

    return {
      storedFileName: safeKey,
      storageKey: safeKey,
      storageProvider: 'local',
      fileStorageReference: targetFilePath,
      fileSize: size,
      mimeType: mimetype,
      fileExtension: extension,
    };
  }

  /**
   * Reads file stream/buffer for private authenticated access.
   * Ensures that only authenticated owners can read their document.
   */
  async getPrivateFileStream(prescription) {
    if (prescription.storageProvider === 'local') {
      const filePath = prescription.fileStorageReference;

      // Verify file exists on disk
      try {
        await fs.promises.access(filePath, fs.constants.R_OK);
      } catch {
        throw new Error('The requested prescription file was not found in storage.');
      }

      const stream = fs.createReadStream(filePath);
      return {
        stream,
        mimeType: prescription.mimeType,
        originalFileName: prescription.originalFileName,
        fileSize: prescription.fileSize,
      };
    }

    if (prescription.storageProvider === 'cloudinary') {
      // In a deployment with Cloudinary, generate a signed download URL or proxy
      const cloudinary = require('cloudinary').v2;
      const signedUrl = cloudinary.utils.private_download_url(
        prescription.storageKey.replace(/\.[^/.]+$/, ''),
        prescription.fileExtension.replace('.', ''),
        { resource_type: prescription.mimeType === 'application/pdf' ? 'raw' : 'image', type: 'authenticated' }
      );
      return {
        redirectUrl: signedUrl,
        mimeType: prescription.mimeType,
        originalFileName: prescription.originalFileName,
      };
    }

    throw new Error(`Unsupported storage provider: ${prescription.storageProvider}`);
  }

  /**
   * Reads raw file buffer for internal service processing (e.g., passing to AI microservice).
   */
  async getPrivateFileBuffer(prescription) {
    if (prescription.storageProvider === 'local') {
      const filePath = prescription.fileStorageReference;
      try {
        return await fs.promises.readFile(filePath);
      } catch {
        throw new Error('The requested prescription file was not found in storage.');
      }
    }

    // Cloudinary or stream fallback
    const fileAccess = await this.getPrivateFileStream(prescription);
    if (fileAccess.redirectUrl) {
      const axios = require('axios');
      const res = await axios.get(fileAccess.redirectUrl, { responseType: 'arraybuffer' });
      return Buffer.from(res.data);
    }

    const chunks = [];
    for await (const chunk of fileAccess.stream) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  /**
   * Deletes file from storage (used during manual deletion or rollback cleanup).
   */
  async deleteFile(prescription) {
    if (!prescription) return;

    if (prescription.storageProvider === 'local' && prescription.fileStorageReference) {
      try {
        if (fs.existsSync(prescription.fileStorageReference)) {
          await fs.promises.unlink(prescription.fileStorageReference);
        }
      } catch (err) {
        console.error('[Storage Cleanup Error] Failed to unlink local file:', err.message);
      }
    } else if (prescription.storageProvider === 'cloudinary' && prescription.storageKey) {
      try {
        const cloudinary = require('cloudinary').v2;
        await cloudinary.uploader.destroy(prescription.storageKey.replace(/\.[^/.]+$/, ''), {
          resource_type: prescription.mimeType === 'application/pdf' ? 'raw' : 'image',
          type: 'authenticated',
        });
      } catch (err) {
        console.error('[Storage Cleanup Error] Failed to delete cloud file:', err.message);
      }
    }
  }
}

module.exports = new StorageService();
