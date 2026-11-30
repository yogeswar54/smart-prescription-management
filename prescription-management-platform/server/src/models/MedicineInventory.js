const mongoose = require('mongoose');

/**
 * MedicineInventory Model – Phase 11
 *
 * Each document represents one medicine line in a pharmacy's inventory.
 * Stock counts are managed carefully: quantity is reserved on order ACCEPTED
 * and decremented on DELIVERED; released back on REJECTED or CANCELLED.
 */

const DOSAGE_FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'powder', 'other'];
const STOCK_STATUSES = ['IN_STOCK', 'OUT_OF_STOCK', 'LOW_STOCK'];

const medicineInventorySchema = new mongoose.Schema(
  {
    pharmacy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    medicineName: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: [200, 'Medicine name must not exceed 200 characters'],
    },

    brandName: {
      type: String,
      trim: true,
      default: '',
    },

    genericName: {
      type: String,
      trim: true,
      default: '',
    },

    strength: {
      type: String,
      trim: true,
      default: '',
    },

    dosageForm: {
      type: String,
      enum: {
        values: DOSAGE_FORMS,
        message: `Dosage form must be one of: ${DOSAGE_FORMS.join(', ')}`,
      },
      required: [true, 'Dosage form is required'],
    },

    manufacturer: {
      type: String,
      trim: true,
      default: '',
    },

    availableQuantity: {
      type: Number,
      required: [true, 'Available quantity is required'],
      min: [0, 'Quantity cannot be negative'],
      default: 0,
    },

    stockStatus: {
      type: String,
      enum: {
        values: STOCK_STATUSES,
        message: `Stock status must be one of: ${STOCK_STATUSES.join(', ')}`,
      },
      default: 'IN_STOCK',
    },

    expiryDate: {
      type: Date,
      default: null,
    },

    // Price per unit in INR
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },

    prescriptionRequired: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Text search index for medicine discovery
medicineInventorySchema.index(
  { medicineName: 'text', brandName: 'text', genericName: 'text' },
  { name: 'medicine_text_search' }
);

medicineInventorySchema.index({ pharmacy: 1, isActive: 1 });
medicineInventorySchema.index({ pharmacy: 1, stockStatus: 1 });

const MedicineInventory = mongoose.model('MedicineInventory', medicineInventorySchema);

module.exports = { MedicineInventory, DOSAGE_FORMS, STOCK_STATUSES };
