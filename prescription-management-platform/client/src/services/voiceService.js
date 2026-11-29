import apiClient from './api'

/**
 * Phase 9 — Multilingual Voice Assistant API Service
 */
export const voiceService = {
  sendMessage: ({ message, language, conversationId }) => {
    return apiClient.post('/patient/voice-assistant/message', {
      message,
      language,
      conversationId,
    })
  },

  getConversations: () => {
    return apiClient.get('/patient/voice-assistant/conversations')
  },

  getConversationById: (id) => {
    return apiClient.get(`/patient/voice-assistant/conversations/${id}`)
  },

  deleteConversation: (id) => {
    return apiClient.delete(`/patient/voice-assistant/conversations/${id}`)
  },
}
