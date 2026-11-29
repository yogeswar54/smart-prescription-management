const mongoose = require('mongoose');
const { z } = require('zod');
const {
  VoiceConversation,
  VOICE_LANGUAGES,
  VOICE_RESPONSE_TYPES,
  SAFE_NAVIGATION_ACTIONS,
} = require('../models/VoiceConversation');
const PrescriptionVerification = require('../models/PrescriptionVerification');
const { MedicationSchedule } = require('../models/MedicationSchedule');
const { MedicationReminder } = require('../models/MedicationReminder');
const { MedicationAdherence } = require('../models/MedicationAdherence');
const { calculateAdherenceSummary } = require('../services/adherenceService');
const { generateVoiceAssistantResponse } = require('../services/aiService');
const { getLocalDayBoundsUtc } = require('../utils/timezone');

/**
 * Phase 9 — Multilingual Voice Assistant Controller
 *
 * Acts as the authenticated API gateway between the React frontend and FastAPI AI service.
 * Enforces strict patient ownership, Zod input validation, safe navigation allowlisting,
 * and bounded conversation history.
 */

const MAX_CONVERSATION_MESSAGES = 30;

const voiceMessagePayloadSchema = z.object({
  message: z
    .string({ required_error: 'Message is required' })
    .trim()
    .min(1, 'Please enter or speak a question.')
    .max(1000, 'Message cannot exceed 1000 characters.'),
  language: z.enum(VOICE_LANGUAGES).optional().default('en'),
  conversationId: z.string().optional().nullable(),
});

/**
 * Build a verified-only patient context snapshot for the AI assistant.
 * Never includes unverified OCR output or another patient's records.
 */
async function buildPatientContextSnapshot(patientId) {
  const { startUtc, endUtc } = getLocalDayBoundsUtc(new Date(), 'Asia/Kolkata');

  const [verifications, activeSchedules, todayReminders, adherenceRecords] =
    await Promise.all([
      PrescriptionVerification.find({
        patient: patientId,
        verificationStatus: 'VERIFIED_BY_PATIENT',
      })
        .sort({ submittedAt: -1 })
        .limit(3)
        .lean(),
      MedicationSchedule.find({
        patient: patientId,
        status: 'ACTIVE',
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      MedicationReminder.find({
        patient: patientId,
        scheduledAt: { $gte: startUtc, $lt: endUtc },
      })
        .sort({ scheduledAt: 1 })
        .limit(10)
        .lean(),
      MedicationAdherence.find({ patient: patientId })
        .sort({ scheduledAt: -1 })
        .limit(50)
        .lean(),
    ]);

  const adherenceMap = new Map(
    adherenceRecords.map((a) => [a.reminder.toString(), a])
  );

  const verifiedPrescriptions = verifications.map((v) => ({
    id: String(v.prescription),
    medicines: (v.medicineReviews || []).map((m) => ({
      medicineName: m.medicineName?.correctedValue || m.medicineName?.originalValue || '',
      strength: m.strength?.correctedValue || m.strength?.originalValue || '',
      dosage: m.dosage?.correctedValue || m.dosage?.originalValue || '',
      frequency: m.frequency?.correctedValue || m.frequency?.originalValue || '',
      duration: m.duration?.correctedValue || m.duration?.originalValue || '',
      instructions: m.instructions?.correctedValue || m.instructions?.originalValue || '',
    })),
  }));

  const mappedReminders = todayReminders.map((r) => {
    const adh = adherenceMap.get(r._id.toString());
    return {
      id: String(r._id),
      medicineName: r.medicineName,
      strength: r.strength || '',
      prescribedDosage: r.prescribedDosage || '',
      localTime: new Date(r.scheduledAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: r.timezone || 'Asia/Kolkata',
      }),
      adherenceStatus: adh?.status || 'PENDING',
    };
  });

  const adherenceSummary = calculateAdherenceSummary(adherenceRecords);

  return {
    verifiedPrescriptions,
    activeSchedules: activeSchedules.map((s) => ({
      id: String(s._id),
      medicineName: s.medicineName,
      strength: s.strength || '',
      prescribedDosage: s.prescribedDosage,
      frequency: s.frequency,
      patientReminderTimes: s.patientReminderTimes || [],
    })),
    todayReminders: mappedReminders,
    adherenceSummary,
    recentAdherence: adherenceRecords.slice(0, 10).map((a) => ({
      medicineName: a.medicineName,
      status: a.status,
      scheduledAt: a.scheduledAt,
    })),
  };
}

/**
 * Validate and sanitize AI response before storing or returning to client.
 */
function sanitizeAiVoiceResponse(aiData, fallbackLang) {
  const responseText =
    typeof aiData?.responseText === 'string' && aiData.responseText.trim()
      ? aiData.responseText.trim()
      : 'I could not process your request right now. Please try again.';

  const language = VOICE_LANGUAGES.includes(aiData?.language)
    ? aiData.language
    : fallbackLang;

  const responseType = VOICE_RESPONSE_TYPES.includes(aiData?.responseType)
    ? aiData.responseType
    : 'TEXT';

  const safeAction = SAFE_NAVIGATION_ACTIONS.includes(aiData?.safeAction)
    ? aiData.safeAction
    : null;

  return {
    responseText,
    language,
    responseType,
    safeAction,
    referencedRecordId: aiData?.referencedRecordId || null,
    providerName: aiData?.providerName || 'rule_based',
  };
}

/**
 * POST /api/v1/patient/voice-assistant/message
 */
async function sendVoiceMessage(req, res, next) {
  try {
    const patientId = req.user.sub;
    const parsed = voiceMessagePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid voice message payload.',
      });
    }

    const { message, language, conversationId } = parsed.data;

    let conversation = null;
    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid conversation identifier format.',
        });
      }
      conversation = await VoiceConversation.findById(conversationId);
      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversation not found.',
        });
      }
      if (conversation.patient.toString() !== patientId) {
        return res.status(403).json({
          success: false,
          message: 'Access forbidden: conversation does not belong to you.',
        });
      }
    } else {
      conversation = new VoiceConversation({
        patient: patientId,
        language,
        messages: [],
      });
    }

    const patientContext = await buildPatientContextSnapshot(patientId);
    const recentHistory = (conversation.messages || []).slice(-6).map((m) => ({
      sender: m.sender,
      messageText: m.messageText,
      responseType: m.responseType,
    }));

    const rawAiResponse = await generateVoiceAssistantResponse({
      message,
      language,
      conversation_history: recentHistory,
      patient_context: patientContext,
    });

    const clean = sanitizeAiVoiceResponse(rawAiResponse, language);

    const now = new Date();
    conversation.language = language;
    conversation.lastMessageAt = now;
    conversation.messages.push(
      {
        sender: 'PATIENT',
        messageText: message,
        language,
        responseType: 'TEXT',
        createdAt: now,
      },
      {
        sender: 'ASSISTANT',
        messageText: clean.responseText,
        language: clean.language,
        responseType: clean.responseType,
        safeAction: clean.safeAction,
        createdAt: new Date(),
      }
    );

    if (conversation.messages.length > MAX_CONVERSATION_MESSAGES) {
      conversation.messages = conversation.messages.slice(-MAX_CONVERSATION_MESSAGES);
    }

    await conversation.save();

    return res.status(200).json({
      success: true,
      data: {
        conversationId: conversation._id,
        responseText: clean.responseText,
        language: clean.language,
        responseType: clean.responseType,
        safeAction: clean.safeAction,
        referencedRecordId: clean.referencedRecordId,
        providerName: clean.providerName,
      },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

/**
 * GET /api/v1/patient/voice-assistant/conversations
 */
async function getConversations(req, res, next) {
  try {
    const patientId = req.user.sub;
    const conversations = await VoiceConversation.find({ patient: patientId })
      .sort({ lastMessageAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      data: { conversations },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/voice-assistant/conversations/:id
 */
async function getConversationById(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid conversation identifier format.',
      });
    }

    const conversation = await VoiceConversation.findById(id).lean();
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found.',
      });
    }
    if (conversation.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: conversation does not belong to you.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { conversation },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/patient/voice-assistant/conversations/:id
 */
async function deleteConversation(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid conversation identifier format.',
      });
    }

    const conversation = await VoiceConversation.findById(id);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found.',
      });
    }
    if (conversation.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden.',
      });
    }

    await VoiceConversation.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: 'Voice conversation deleted.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  sendVoiceMessage,
  getConversations,
  getConversationById,
  deleteConversation,
  sanitizeAiVoiceResponse,
};
