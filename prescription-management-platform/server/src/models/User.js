const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User Model — shared across all three roles: PATIENT, PHARMACY, ADMIN
 *
 * Security decisions:
 * - passwordHash is excluded from all query results by default (select: false)
 * - Email is normalised to lowercase before saving so "User@Example.com"
 *   and "user@example.com" are treated as the same account
 * - bcrypt salt rounds = 12 — strong enough for a healthcare app without
 *   being excessively slow
 */

const ROLES = ['PATIENT', 'PHARMACY', 'DOCTOR', 'ADMIN'];
const ACCOUNT_STATUSES = ['ACTIVE', 'PENDING_APPROVAL', 'REJECTED', 'SUSPENDED'];
const SUPPORTED_LANGUAGES = ['en', 'te', 'hi', 'ta', 'kn', 'ml'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must not exceed 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true, // normalise before saving
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },

    phone: {
      type: String,
      trim: true,
      match: [/^\+?[1-9]\d{6,14}$/, 'Please enter a valid phone number'],
      default: null,
    },

    // Never stored in plain text — always bcrypt hash
    passwordHash: {
      type: String,
      required: true,
      select: false, // never returned in query results unless explicitly asked
    },

    role: {
      type: String,
      enum: {
        values: ROLES,
        message: 'Role must be one of: PATIENT, PHARMACY, ADMIN',
      },
      required: true,
    },

    preferredLanguage: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      default: 'en',
    },

    accountStatus: {
      type: String,
      enum: {
        values: ACCOUNT_STATUSES,
        message: 'Invalid account status',
      },
      default: 'ACTIVE',
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
  }
);

// --- Indexes ---
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1 });
userSchema.index({ accountStatus: 1 });

/**
 * Hash password before saving.
 * Only runs when passwordHash field is new or modified.
 * This prevents double-hashing on unrelated saves.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (err) {
    next(err);
  }
});

/**
 * Instance method: compare a plain-text password with the stored hash.
 * Used during login — never compare passwords manually elsewhere.
 */
userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

/**
 * Instance method: return a safe user object (no passwordHash).
 * Use this whenever you need to send user data to the client.
 */
userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    preferredLanguage: this.preferredLanguage,
    accountStatus: this.accountStatus,
    isEmailVerified: this.isEmailVerified,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);

module.exports = { User, ROLES, ACCOUNT_STATUSES, SUPPORTED_LANGUAGES };
