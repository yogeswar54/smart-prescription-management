const mongoose = require('mongoose');

/**
 * Phase 9 — Voice Conversation Model
 *
 * Stores bounded text-only conversation context per patient.
 * Never stores raw audio recordings or unrestricted medical records.
 */

const VOICE_LANGUAGES = ['en', 'te', 'hi', 'ta', 'kn', 'ml'];
const VOICE_RESPONSE_TYPES = [
  'TEXT',
  'PRESCRIPTION_INFO',
  'SCHEDULE_INFO',
  'ADHERENCE_INFO',
  'NAVIGATION',
];
const SAFE_NAVIGATION_ACTIONS = [
  'OPEN_PRESCRIPTIONS',
  'OPEN_MEDICATION_SCHEDULE',
  'OPEN_MEDICATION_HISTORY',
  'OPEN_GUARDIAN_SETTINGS',
  'OPEN_PROFILE',
];

const voiceMessageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ['PATIENT', 'ASSISTANT'],
      required: true,
    },
    messageText: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    language: {
      type: String,
      enum: VOICE_LANGUAGES,
      default: 'en',
    },
    responseType: {
      type: String,
      enum: VOICE_RESPONSE_TYPES,
      default: 'TEXT',
    },
    safeAction: {
      type: String,
      enum: [...SAFE_NAVIGATION_ACTIONS, null],
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const voiceConversationSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Conversation must belong to an authenticated patient'],
      index: true,
    },
    language: {
      type: String,
      enum: VOICE_LANGUAGES,
      default: 'en',
    },
    messages: {
      type: [voiceMessageSchema],
      default: [],
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

voiceConversationSchema.index({ patient: 1, lastMessageAt: -1 });

module.exports = {
  VoiceConversation: mongoose.model('VoiceConversation', voiceConversationSchema),
  VOICE_LANGUAGES,
  VOICE_RESPONSE_TYPES,
  SAFE_NAVIGATION_ACTIONS,
};
