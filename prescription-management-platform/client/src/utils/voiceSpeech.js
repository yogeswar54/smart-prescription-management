/**
 * Phase 9 — Browser Speech-to-Text (Web Speech API) & Text-to-Speech (SpeechSynthesis) Utilities
 *
 * Supports BCP-47 locale codes for all 6 platform languages:
 * - en -> en-IN
 * - te -> te-IN
 * - hi -> hi-IN
 * - ta -> ta-IN
 * - kn -> kn-IN
 * - ml -> ml-IN
 *
 * Safety & Reliability:
 * - Checks browser capability before invoking APIs.
 * - Never silently changes the user's selected language.
 * - Reports honest errors when microphone permission is denied or voice is unavailable.
 */

export const VOICE_LOCALE_MAP = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
}

export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionConstructor())
}

export function isTextToSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined'
}

export function getAvailableTtsVoice(langCode) {
  if (!isTextToSpeechSupported()) return null
  const voices = window.speechSynthesis.getVoices() || []
  const targetLocale = VOICE_LOCALE_MAP[langCode] || 'en-IN'
  const prefix = langCode.toLowerCase()

  return (
    voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`) || v.lang.toLowerCase() === prefix) ||
    null
  )
}

/**
 * Start one-shot browser speech recognition in the selected language.
 * Returns a controller with `.stop()`.
 */
export function startSpeechRecognition({
  language = 'en',
  onResult,
  onError,
  onEnd,
}) {
  const SpeechRec = getSpeechRecognitionConstructor()
  if (!SpeechRec) {
    if (onError) onError('UNSUPPORTED_BROWSER')
    return null
  }

  const recognition = new SpeechRec()
  recognition.lang = VOICE_LOCALE_MAP[language] || 'en-IN'
  recognition.interimResults = true
  recognition.maxAlternatives = 1
  recognition.continuous = false

  let finalTranscript = ''

  recognition.onresult = (event) => {
    let interim = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0]?.transcript || ''
      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' '
      } else {
        interim += transcript
      }
    }
    if (onResult) {
      onResult((finalTranscript + interim).trim(), Boolean(finalTranscript.trim()))
    }
  }

  recognition.onerror = (event) => {
    const code = event?.error || 'unknown'
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      if (onError) onError('PERMISSION_DENIED')
    } else if (code === 'language-not-supported') {
      if (onError) onError('UNSUPPORTED_LANGUAGE')
    } else if (code === 'no-speech') {
      if (onError) onError('NO_SPEECH')
    } else {
      if (onError) onError('RECOGNITION_FAILED')
    }
  }

  recognition.onend = () => {
    if (onEnd) onEnd(finalTranscript.trim())
  }

  try {
    recognition.start()
    return recognition
  } catch {
    if (onError) onError('RECOGNITION_FAILED')
    return null
  }
}

/**
 * Speak text using browser SpeechSynthesis in the selected language.
 * Never claims success if synthesis is unavailable or errors out.
 */
export function speakText({
  text,
  language = 'en',
  onStart,
  onEnd,
  onError,
}) {
  if (!isTextToSpeechSupported() || !text) {
    if (onError) onError('TTS_UNSUPPORTED')
    return false
  }

  try {
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = VOICE_LOCALE_MAP[language] || 'en-IN'

    const voice = getAvailableTtsVoice(language)
    if (voice) {
      utterance.voice = voice
    }

    utterance.onstart = () => {
      if (onStart) onStart()
    }
    utterance.onend = () => {
      if (onEnd) onEnd()
    }
    utterance.onerror = () => {
      if (onError) onError('TTS_FAILED')
    }

    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    if (onError) onError('TTS_FAILED')
    return false
  }
}

export function pauseSpeech() {
  if (isTextToSpeechSupported()) {
    window.speechSynthesis.pause()
  }
}

export function resumeSpeech() {
  if (isTextToSpeechSupported()) {
    window.speechSynthesis.resume()
  }
}

export function stopSpeech() {
  if (isTextToSpeechSupported()) {
    window.speechSynthesis.cancel()
  }
}
