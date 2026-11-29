import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { voiceService } from '../../services/voiceService'
import {
  isSpeechRecognitionSupported,
  isTextToSpeechSupported,
  getAvailableTtsVoice,
  startSpeechRecognition,
  speakText,
  pauseSpeech,
  resumeSpeech,
  stopSpeech,
} from '../../utils/voiceSpeech'
import PageHeader from '../../components/common/PageHeader'

// Strict allowlist mapping for safe frontend navigation actions
const SAFE_ACTION_ROUTES = {
  OPEN_PRESCRIPTIONS: '/patient/prescriptions',
  OPEN_MEDICATION_SCHEDULE: '/patient/medication-schedule',
  OPEN_MEDICATION_HISTORY: '/patient/history',
  OPEN_GUARDIAN_SETTINGS: '/patient/guardian',
  OPEN_PROFILE: '/patient/profile',
}

export default function PatientVoice() {
  const navigate = useNavigate()
  const { language, setLanguage, supportedLanguages, t } = useLanguage()

  // Voice assistant language defaults to patient's saved language preference
  const [voiceLang, setVoiceLang] = useState(language || 'en')
  const [micState, setMicState] = useState('idle') // 'idle' | 'listening' | 'processing' | 'responding' | 'error'
  const [inputText, setInputText] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [errorMsg, setErrorMsg] = useState('')
  const [ttsNotice, setTtsNotice] = useState('')
  const [voiceResponseEnabled, setVoiceResponseEnabled] = useState(false)
  const [speakingMsgId, setSpeakingMsgId] = useState(null)
  const [isPaused, setIsPaused] = useState(false)

  const recognitionRef = useRef(null)
  const speechSupported = isSpeechRecognitionSupported()
  const ttsSupported = isTextToSpeechSupported()

  // Sync voiceLang if global language changes
  useEffect(() => {
    if (language) setVoiceLang(language)
  }, [language])

  // Load latest conversation on mount
  const loadLatestConversation = useCallback(async () => {
    try {
      const res = await voiceService.getConversations()
      const list = res.data.data?.conversations || []
      if (list.length > 0) {
        setConversationId(list[0]._id)
        setMessages(list[0].messages || [])
      }
    } catch {
      // Non-blocking if no history yet
    }
  }, [])

  useEffect(() => {
    loadLatestConversation()
    return () => {
      stopSpeech()
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop()
        } catch {
          // ignore
        }
      }
    }
  }, [loadLatestConversation])

  function handleLanguageChange(newLang) {
    setVoiceLang(newLang)
    setLanguage(newLang)
    setErrorMsg('')
    setTtsNotice('')
  }

  function handleStartListening() {
    setErrorMsg('')
    if (!speechSupported) {
      setMicState('error')
      setErrorMsg(t('voiceUnsupportedBrowser') || 'Speech recognition is not supported in this browser. Please type your question below.')
      return
    }

    setMicState('listening')
    recognitionRef.current = startSpeechRecognition({
      language: voiceLang,
      onResult: (transcript) => {
        setInputText(transcript)
      },
      onError: (errCode) => {
        setMicState('error')
        if (errCode === 'PERMISSION_DENIED') {
          setErrorMsg(t('voiceMicDenied') || 'Microphone permission denied. Please allow microphone access or type your question below.')
        } else if (errCode === 'UNSUPPORTED_LANGUAGE') {
          setErrorMsg(t('voiceUnsupportedLang') || 'Speech recognition for this language is not supported by your browser. Please use the text box below.')
        } else if (errCode === 'NO_SPEECH') {
          setErrorMsg(t('voiceNoSpeech') || 'No speech detected. Please speak clearly or type your question.')
        } else {
          setErrorMsg(t('voiceRecognitionFailed') || 'Could not recognize speech. Please try again or type your question.')
        }
      },
      onEnd: () => {
        setMicState((prev) => (prev === 'listening' ? 'idle' : prev))
      },
    })
  }

  function handleStopListening() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
    }
    setMicState('idle')
  }

  function handlePlayResponse(text, msgId) {
    setTtsNotice('')
    if (!ttsSupported) {
      setTtsNotice(t('ttsUnavailable') || 'Text-to-speech is not supported in this browser. Showing text response only.')
      return
    }
    const voice = getAvailableTtsVoice(voiceLang)
    if (!voice && voiceLang !== 'en') {
      setTtsNotice(t('ttsVoiceFallback') || 'A native voice for the selected language was not found on this device. Attempting fallback playback.')
    }

    const started = speakText({
      text,
      language: voiceLang,
      onStart: () => {
        setSpeakingMsgId(msgId)
        setIsPaused(false)
        setMicState('responding')
      },
      onEnd: () => {
        setSpeakingMsgId(null)
        setIsPaused(false)
        setMicState('idle')
      },
      onError: () => {
        setSpeakingMsgId(null)
        setIsPaused(false)
        setMicState('idle')
        setTtsNotice(t('ttsFailed') || 'Audio playback failed. Please read the text response.')
      },
    })

    if (!started) {
      setTtsNotice(t('ttsUnavailable') || 'Audio playback is unavailable. Showing text response only.')
    }
  }

  async function handleSubmitQuestion(customText = null) {
    const question = (customText ?? inputText).trim()
    if (!question) {
      setErrorMsg(t('voiceEmptyInput') || 'Please speak or type a question first.')
      return
    }

    setErrorMsg('')
    setTtsNotice('')
    setMicState('processing')

    const optimisticPatientMsg = {
      _id: `temp-${Date.now()}`,
      sender: 'PATIENT',
      messageText: question,
      language: voiceLang,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimisticPatientMsg])
    if (customText === null) setInputText('')

    try {
      const res = await voiceService.sendMessage({
        message: question,
        language: voiceLang,
        conversationId,
      })

      const data = res.data.data
      setConversationId(data.conversationId)

      const assistantMsgId = `assistant-${Date.now()}`
      const assistantMsg = {
        _id: assistantMsgId,
        sender: 'ASSISTANT',
        messageText: data.responseText,
        language: data.language,
        responseType: data.responseType,
        safeAction: data.safeAction,
        createdAt: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, assistantMsg])
      setMicState('idle')

      if (voiceResponseEnabled) {
        handlePlayResponse(data.responseText, assistantMsgId)
      }
    } catch (err) {
      setMicState('error')
      setErrorMsg(
        err.response?.data?.message ||
          t('voiceAiUnavailable') ||
          'Voice assistant is temporarily unavailable. Please try again.'
      )
    }
  }

  async function handleClearHistory() {
    stopSpeech()
    if (conversationId) {
      try {
        await voiceService.deleteConversation(conversationId)
      } catch {
        // ignore
      }
    }
    setConversationId(null)
    setMessages([])
    setErrorMsg('')
  }

  const suggestedQuestions = [
    t('voiceSuggest1') || 'Explain my prescription.',
    t('voiceSuggest2') || 'What medicines are scheduled today?',
    t('voiceSuggest3') || 'What is my next medicine reminder?',
    t('voiceSuggest4') || 'Show my medication history.',
    t('voiceSuggest5') || 'How can I add a guardian?',
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={`🎙️ ${t('voiceAssistantTitle') || 'Multilingual Voice Assistant'}`}
        subtitle={t('voiceAssistantSubtitle') || 'Ask questions about your verified prescriptions, daily schedule, or adherence in your preferred language.'}
        actions={
          messages.length > 0 && (
            <button
              onClick={handleClearHistory}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              🗑️ {t('clearConversation') || 'Clear History'}
            </button>
          )
        }
      />

      {/* Safety Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900">
        <strong>⚕️ {t('safetyNotice') || 'Healthcare Safety Notice'}:</strong>{' '}
        {t('voiceSafetyNote') ||
          'This assistant only explains your verified prescription records and schedule. It never diagnoses, prescribes, or recommends changing dosages.'}
      </div>

      {/* Controls Bar: Language + Voice Response Toggle */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label htmlFor="voice-lang" className="text-xs font-bold text-gray-700">
            🌐 {t('selectLanguage') || 'Language'}:
          </label>
          <select
            id="voice-lang"
            value={voiceLang}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-800"
          >
            {supportedLanguages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} ({l.name})
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={voiceResponseEnabled}
            onChange={(e) => setVoiceResponseEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-blue-600"
          />
          🔊 {t('voiceAutoReadToggle') || 'Read responses aloud automatically'}
        </label>
      </div>

      {/* Microphone & Text Input Card */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onClick={micState === 'listening' ? handleStopListening : handleStartListening}
            aria-label={micState === 'listening' ? 'Stop listening' : 'Start speaking'}
            className={`w-full sm:w-auto px-6 py-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2.5 transition shadow-xs ${
              micState === 'listening'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : micState === 'processing'
                ? 'bg-amber-500 text-white cursor-wait'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <span className="text-lg">{micState === 'listening' ? '⏹️' : '🎙️'}</span>
            <span>
              {micState === 'listening' && (t('micListening') || 'Listening... Tap to Stop')}
              {micState === 'processing' && (t('micProcessing') || 'Processing...')}
              {micState === 'responding' && (t('micResponding') || 'Speaking...')}
              {(micState === 'idle' || micState === 'error') && (t('micIdle') || 'Tap to Speak')}
            </span>
          </button>

          <div className="flex-1 w-full flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmitQuestion()
              }}
              placeholder={t('voiceInputPlaceholder') || 'Recognized speech appears here, or type your question...'}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => handleSubmitQuestion()}
              disabled={micState === 'processing'}
              className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition disabled:opacity-50"
            >
              {t('sendQuestion') || 'Ask'}
            </button>
          </div>
        </div>

        {!speechSupported && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
            ℹ️ {t('voiceUnsupportedBrowser') || 'Browser speech recognition is unavailable here. Use the text box above to ask questions in any of the 6 languages.'}
          </p>
        )}

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            ⚠️ {errorMsg}
          </p>
        )}

        {ttsNotice && (
          <p className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-xl p-3">
            ℹ️ {ttsNotice}
          </p>
        )}

        {/* Suggested Questions */}
        <div>
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-2">
            {t('suggestedQuestions') || 'Suggested Questions'}
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setInputText(q)
                  handleSubmitQuestion(q)
                }}
                className="px-3 py-1.5 bg-gray-100 hover:bg-blue-50 hover:text-blue-700 text-gray-700 rounded-full text-xs font-medium transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conversation History */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-900">
          💬 {t('conversationHistory') || 'Conversation'}
        </h3>

        {messages.length === 0 ? (
          <p className="text-xs text-gray-500 py-6 text-center">
            {t('voiceEmptyConversation') || 'Ask a question using your microphone or by typing above.'}
          </p>
        ) : (
          <div className="space-y-3">
            {messages.map((m, idx) => {
              const msgId = m._id || `msg-${idx}`
              const isPatient = m.sender === 'PATIENT'
              const routePath = m.safeAction ? SAFE_ACTION_ROUTES[m.safeAction] : null

              return (
                <div
                  key={msgId}
                  className={`rounded-2xl p-4 text-sm ${
                    isPatient
                      ? 'bg-blue-600 text-white ml-auto max-w-[85%]'
                      : 'bg-gray-50 border border-gray-200 text-gray-900 mr-auto max-w-[90%]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-[10px] font-bold uppercase ${isPatient ? 'text-blue-100' : 'text-gray-500'}`}>
                      {isPatient ? (t('youLabel') || 'You') : (t('assistantLabel') || 'MediScript Assistant')} · {(m.language || voiceLang).toUpperCase()}
                    </span>
                    <span className={`text-[10px] ${isPatient ? 'text-blue-100' : 'text-gray-400'}`}>
                      {m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>

                  <p className="leading-relaxed whitespace-pre-wrap">{m.messageText}</p>

                  {!isPatient && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {ttsSupported && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePlayResponse(m.messageText, msgId)}
                            className="px-3 py-1 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold"
                          >
                            🔊 {speakingMsgId === msgId ? (t('replayAudio') || 'Replay') : (t('listenAudio') || 'Listen')}
                          </button>

                          {speakingMsgId === msgId && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isPaused) {
                                    resumeSpeech()
                                    setIsPaused(false)
                                  } else {
                                    pauseSpeech()
                                    setIsPaused(true)
                                  }
                                }}
                                className="px-3 py-1 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold"
                              >
                                {isPaused ? `▶️ ${t('resumeAudio') || 'Resume'}` : `⏸️ ${t('pauseAudio') || 'Pause'}`}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  stopSpeech()
                                  setSpeakingMsgId(null)
                                  setIsPaused(false)
                                  setMicState('idle')
                                }}
                                className="px-3 py-1 bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 rounded-lg text-xs font-semibold"
                              >
                                ⏹️ {t('stopAudio') || 'Stop'}
                              </button>
                            </>
                          )}
                        </>
                      )}

                      {routePath && (
                        <button
                          type="button"
                          onClick={() => navigate(routePath)}
                          className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                        >
                          ➡️ {t('openRequestedPage') || 'Open Page'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
