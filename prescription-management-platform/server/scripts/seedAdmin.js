/**
 * Admin Seeding Script
 * Usage:  npm run seed:admin
 *
 * Reads admin credentials from environment variables — never hardcoded.
 * Safe to run multiple times: will not create a duplicate if the email already exists.
 *
 * Required .env variables:
 *   MONGODB_URI
 *   JWT_ACCESS_SECRET    (needed to satisfy validateEnv — not used by the script itself)
 *   JWT_REFRESH_SECRET
 *   ADMIN_NAME
 *   ADMIN_EMAIL
 *   ADMIN_PASSWORD
 */
require('dotenv').config();
const mongoose = require('mongoose');
const { User } = require('../src/models/User');

async function seedAdmin() {
  // Validate required variables
  const required = ['MONGODB_URI', 'ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error('[Seed] Missing environment variables:', missing.join(', '));
    console.error('[Seed] Please set them in your .env file and try again.');
    process.exit(1);
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  // Basic password strength check
  if (ADMIN_PASSWORD.length < 8) {
    console.error('[Seed] ADMIN_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('[Seed] Connected to MongoDB');

    const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
    if (existing) {
      console.log('[Seed] Admin account already exists for:', ADMIN_EMAIL.toLowerCase());
      console.log('[Seed] No changes made. Run with a different ADMIN_EMAIL to create another admin.');
      process.exit(0);
    }

    const admin = new User({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,       // schema lowercases automatically
      passwordHash: ADMIN_PASSWORD, // pre-save hook hashes it
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
      isEmailVerified: true,
    });

    await admin.save();

    // Never print the password or the hash
    console.log('[Seed] ✅ Admin account created successfully');
    console.log('[Seed]    Name  :', admin.name);
    console.log('[Seed]    Email :', admin.email);
    console.log('[Seed]    Role  :', admin.role);
    console.log('[Seed]    ID    :', admin._id.toString());
  } catch (err) {
    console.error('[Seed] Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('[Seed] Disconnected from MongoDB');
  }
}

seedAdmin();
