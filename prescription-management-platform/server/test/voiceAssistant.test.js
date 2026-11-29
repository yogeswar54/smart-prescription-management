const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const {
  VoiceConversation,
  VOICE_LANGUAGES,
  SAFE_NAVIGATION_ACTIONS,
} = require('../src/models/VoiceConversation');
const { sanitizeAiVoiceResponse } = require('../src/controllers/voiceAssistantController');
const { authorizeRoles } = require('../src/middleware/auth');

test.describe('Phase 9 Multilingual Voice Assistant', () => {
  const patientId = new mongoose.Types.ObjectId();

  test('VoiceConversation validates supported 6 languages and message structure', async () => {
    for (const lang of VOICE_LANGUAGES) {
      const conv = new VoiceConversation({
        patient: patientId,
        language: lang,
        messages: [
          {
            sender: 'PATIENT',
            messageText: 'What medicines do I take today?',
            language: lang,
          },
          {
            sender: 'ASSISTANT',
            messageText: 'You have Amoxicillin 500 mg at 08:00 AM.',
            language: lang,
            responseType: 'SCHEDULE_INFO',
          },
        ],
      });
      await conv.validate();
    }

    const badLang = new VoiceConversation({
      patient: patientId,
      language: 'es',
    });
    await assert.rejects(() => badLang.validate());
  });

  test('sanitizeAiVoiceResponse rejects arbitrary navigation actions and malformed payloads', () => {
    const malicious = {
      responseText: 'Redirecting...',
      language: 'xx',
      responseType: 'EXECUTE_SCRIPT',
      safeAction: 'DROP_DATABASE',
    };

    const sanitized = sanitizeAiVoiceResponse(malicious, 'hi');
    assert.equal(sanitized.language, 'hi');
    assert.equal(sanitized.responseType, 'TEXT');
    assert.equal(sanitized.safeAction, null);

    // Valid allowlisted action passes
    const valid = sanitizeAiVoiceResponse(
      {
        responseText: 'Opening prescriptions.',
        language: 'en',
        responseType: 'NAVIGATION',
        safeAction: SAFE_NAVIGATION_ACTIONS[0],
      },
      'en'
    );
    assert.equal(valid.safeAction, 'OPEN_PRESCRIPTIONS');
    assert.equal(valid.responseType, 'NAVIGATION');
  });

  test('RBAC blocks PHARMACY role from patient voice assistant endpoints', () => {
    const guard = authorizeRoles('PATIENT');
    let statusCode = null;
    guard(
      { user: { sub: patientId.toString(), role: 'PHARMACY' } },
      {
        status(code) {
          statusCode = code;
          return { json() {} };
        },
      },
      () => {}
    );
    assert.equal(statusCode, 403);
  });
});
