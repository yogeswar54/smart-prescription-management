const mongoose = require('mongoose');

/**
 * Phase 10 — DoctorAvailability Model
 *
 * Stores weekly availability slots and blocked dates for approved doctors.
 */

const availabilitySlotSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number, // 0 = Sunday .. 6 = Saturday
      required: true,
      min: 0,
      max: 6,
    },
    startTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Start time must be in HH:MM format'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'End time must be in HH:MM format'],
    },
    slotDurationMinutes: {
      type: Number,
      default: 30,
      min: 10,
      max: 120,
    },
  },
  { _id: true }
);

const doctorAvailabilitySchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },
    isAcceptingConsultations: {
      type: Boolean,
      default: true,
    },
    weeklySlots: {
      type: [availabilitySlotSchema],
      default: [],
    },
    blockedDates: {
      type: [String], // YYYY-MM-DD
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = {
  DoctorAvailability: mongoose.model('DoctorAvailability', doctorAvailabilitySchema),
};
