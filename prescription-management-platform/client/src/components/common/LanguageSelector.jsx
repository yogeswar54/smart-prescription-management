import { useLanguage } from '../../context/LanguageContext'

export default function LanguageSelector({ className = '' }) {
  const { language, setLanguage, supportedLanguages } = useLanguage()

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <span className="text-gray-400 text-xs mr-1.5 hidden sm:inline">🌐</span>
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        className="bg-white border border-gray-200 text-gray-800 text-xs font-semibold rounded-xl px-2.5 py-1.5 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs hover:border-gray-300 transition cursor-pointer"
        aria-label="Select Language"
      >
        {supportedLanguages.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native} ({l.name})
          </option>
        ))}
      </select>
    </div>
  )
}
