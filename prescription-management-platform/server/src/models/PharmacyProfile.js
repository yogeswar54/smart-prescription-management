const mongoose = require('mongoose');

/**
 * PharmacyProfile Model
 *
 * Stores pharmacy-specific details separately from the base User model.
 * Extended in Phase 11 with operational, location, and delivery fields.
 *
 * The `user` field is a 1-to-1 reference to the User document.
 */
const pharmacyProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    pharmacyName: {
      type: String,
      required: [true, 'Pharmacy name is required'],
      trim: true,
      maxlength: [200, 'Pharmacy name must not exceed 200 characters'],
    },

    contactPersonName: {
      type: String,
      required: [true, 'Contact person name is required'],
      trim: true,
    },

    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },

    licenseNumber: {
      type: String,
      trim: true,
      default: '',
    },

    phone: {
      type: String,
      trim: true,
      default: '',
    },

    city: {
      type: String,
      trim: true,
      default: '',
    },

    pinCode: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },

    operatingHours: {
      type: String,
      trim: true,
      default: '',
    },

    deliveryAvailable: {
      type: Boolean,
      default: false,
    },

    serviceableAreas: {
      type: [String],
      default: [],
    },

    // Approval audit trail — set by admin when approving/suspending
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

pharmacyProfileSchema.index({ user: 1 }, { unique: true });

const PharmacyProfile = mongoose.model('PharmacyProfile', pharmacyProfileSchema);

module.exports = { PharmacyProfile };
