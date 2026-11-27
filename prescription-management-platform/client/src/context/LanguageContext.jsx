import { createContext, useContext, useState, useCallback } from 'react'
import { translations, SUPPORTED_LANGUAGES } from '../i18n/translations'
import { useAuth } from './AuthContext'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const { user } = useAuth() || {}

  // Initial language preference: user.preferredLanguage || localStorage || 'en'
  const [language, setLanguageState] = useState(() => {
    return localStorage.getItem('mediscript_language') || user?.preferredLanguage || 'en'
  })

  const setLanguage = useCallback((newLang) => {
    const valid = SUPPORTED_LANGUAGES.some((l) => l.code === newLang)
    const safeLang = valid ? newLang : 'en'
    setLanguageState(safeLang)
    localStorage.setItem('mediscript_language', safeLang)
  }, [])

  // Translation helper: t('key')
  const t = useCallback(
    (key) => {
      const langDict = translations[language] || translations['en']
      return langDict[key] || translations['en']?.[key] || key
    },
    [language]
  )

  const value = {
    language,
    setLanguage,
    t,
    supportedLanguages: SUPPORTED_LANGUAGES,
  }

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return context
}
