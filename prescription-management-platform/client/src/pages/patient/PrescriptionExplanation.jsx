import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import { prescriptionService } from '../../services/prescriptionService'
import { useLanguage } from '../../context/LanguageContext'
import { SUPPORTED_LANGUAGES } from '../../i18n/translations'

export default function PrescriptionExplanation() {
  const { id } = useParams()
  const { language, setLanguage, t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [explanation, setExplanation] = useState(null)
  const [availableLanguages, setAvailableLanguages] = useState([])
  const [prescriptionMeta, setPrescriptionMeta] = useState(null)

  // Document preview modal
  const [showDocModal, setShowDocModal] = useState(false)
  const [blobUrl, setBlobUrl] = useState('')

  useEffect(() => {
    let currentBlob = null

    async function loadExplanationData(selectedLang) {
      try {
        setGenerating(true)
        setError('')
        // POST to generate or retrieve cached explanation for this language
        const res = await prescriptionService.generateExplanation(id, selectedLang)
        setExplanation(res.data.data.explanation)

        // Also fetch metadata
        const metaRes = await prescriptionService.getExplanation(id, selectedLang)
        setAvailableLanguages(metaRes.data.data.availableLanguages || [])
        setPrescriptionMeta(metaRes.data.data.prescription)
      } catch (err) {
        setError(err?.response?.data?.message || 'Could not load patient explanation in selected language.')
      } finally {
        setLoading(false)
        setGenerating(false)
      }
    }

    if (id) {
      loadExplanationData(language)
    }

    return () => {
      if (currentBlob) URL.revokeObjectURL(currentBlob)
    }
  }, [id, language])

  // Fetch document preview blob on demand when user opens modal
  async function handleOpenDocModal() {
    if (!blobUrl) {
      try {
        const fileRes = await prescriptionService.getPrescriptionFileBlob(id, false)
        const url = URL.createObjectURL(fileRes.data)
        setBlobUrl(url)
      } catch {
        // Handled silently
      }
    }
    setShowDocModal(true)
  }

  function handleLanguageChange(newLang) {
    setLanguage(newLang)
  }

  if (loading) {
    return <LoadingState message="Preparing multilingual patient explanation…" />
  }

  if (error && !explanation) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          title="Explanation Unavailable"
          message={error}
          onRetry={() => window.location.reload()}
        />
        <div className="mt-4 text-center">
          <Link
            to={`/patient/prescriptions/${id}/verify`}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            ← Verify Prescription First
          </Link>
        </div>
      </div>
    )
  }

  const medicines = explanation?.medicineExplanations || []
  const hasWarnings = Boolean(explanation?.safetyWarning)

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <PageHeader
        title={t('patientFriendlyExplanation')}
        subtitle={`Simple instructions for "${prescriptionMeta?.title || 'Prescription'}"`}
        badge={
          prescriptionMeta?.verificationStatus === 'VERIFIED_BY_PATIENT'
            ? 'Verified by Patient'
            : prescriptionMeta?.verificationStatus || 'Active'
        }
        badgeColor={
          prescriptionMeta?.verificationStatus === 'VERIFIED_BY_PATIENT'
            ? 'bg-emerald-100 text-emerald-800'
            : 'bg-amber-100 text-amber-800'
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenDocModal}
              className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
            >
              <span>🖼️</span> View Original Document
            </button>
            <Link
              to={`/patient/prescriptions/${id}/verify`}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              ✏️ Re-verify Details
            </Link>
            <Link
              to={`/patient/prescriptions/${id}`}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              ← Back
            </Link>
          </div>
        }
      />

      {/* Six Indian Languages Selector Bar */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-3">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100 text-xs">
          <span className="font-bold text-gray-700 flex items-center gap-1.5">
            <span>🌐</span> {t('selectLanguage')}:
          </span>
          {generating && (
            <span className="text-blue-600 font-semibold flex items-center gap-1 text-[11px]">
              <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              Translating…
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {SUPPORTED_LANGUAGES.map((langItem) => {
            const isSelected = language === langItem.code
            const isCached = availableLanguages.includes(langItem.code)

            return (
              <button
                key={langItem.code}
                onClick={() => handleLanguageChange(langItem.code)}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition text-left flex flex-col justify-between ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-gray-50 text-gray-800 hover:bg-gray-100'
                }`}
              >
                <span className="text-sm block">{langItem.native}</span>
                <span className={`text-[10px] block font-normal mt-0.5 ${isSelected ? 'text-blue-100' : 'text-gray-400'}`}>
                  {langItem.name} {isCached && !isSelected ? '• Saved' : ''}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Mandatory Clinical Safety Notice */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
        <span className="text-xl leading-none mt-0.5">⚠️</span>
        <div className="space-y-1">
          <p className="font-bold text-amber-950">{t('safetyNotice')}</p>
          <p className="text-amber-800 leading-relaxed">{t('safetyDisclaimer')}</p>
        </div>
      </div>

      {/* Unresolved Warnings Banner */}
      {hasWarnings && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
          <span className="font-bold block">⚠️ Doctor Clarification Required:</span>
          <p className="text-rose-800 leading-relaxed">{explanation.safetyWarning}</p>
        </div>
      )}

      {/* Summary Card in Selected Language */}
      {explanation?.summaryText && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-2">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">
            {explanation.languageName} Overview
          </span>
          <p className="text-sm font-semibold text-gray-800 leading-relaxed">
            {explanation.summaryText}
          </p>
        </div>
      )}

      {/* Structured Medicine Explanations */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-gray-900 flex items-center justify-between">
          <span>{t('medications')} ({medicines.length})</span>
          <span className="text-xs font-normal text-gray-500">
            Medicine names and strengths are preserved in original format for patient safety
          </span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {medicines.map((med, idx) => {
            const hasFlags = med.unresolvedFlags && med.unresolvedFlags.length > 0

            return (
              <div
                key={idx}
                className={`bg-white rounded-2xl border p-5 space-y-4 shadow-xs transition hover:shadow-md ${
                  hasFlags ? 'border-amber-200 bg-amber-50/10' : 'border-gray-100'
                }`}
              >
                {/* Medicine Title Banner */}
                <div className="flex justify-between items-start border-b border-gray-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                      Medicine #{idx + 1}
                    </span>
                    <h4 className="text-lg font-black text-gray-900 tracking-tight mt-0.5">
                      {med.medicineName}
                      {med.strength && (
                        <span className="ml-2 text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                          {med.strength}
                        </span>
                      )}
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                    Verified
                  </span>
                </div>

                {/* Patient-Friendly Explanation Box */}
                <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl text-xs space-y-1">
                  <span className="text-[10px] font-bold text-blue-800 uppercase block">
                    {t('howToTake')}:
                  </span>
                  <p className="text-blue-950 font-medium leading-relaxed">
                    {med.simpleExplanation}
                  </p>
                </div>

                {/* Structured Prescription Parameters */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2 bg-gray-50 rounded-lg">
                    <span className="text-[10px] font-medium text-gray-400 block uppercase">
                      {t('dosageInstructions')}
                    </span>
                    <span className="font-semibold text-gray-900 block mt-0.5">
                      {med.prescribedDosage || 'As directed'}
                    </span>
                  </div>

                  <div className="p-2 bg-gray-50 rounded-lg">
                    <span className="text-[10px] font-medium text-gray-400 block uppercase">
                      Frequency
                    </span>
                    <span className="font-semibold text-blue-700 block mt-0.5">
                      {med.frequency || 'As directed'}
                    </span>
                  </div>

                  <div className="p-2 bg-gray-50 rounded-lg">
                    <span className="text-[10px] font-medium text-gray-400 block uppercase">
                      Duration
                    </span>
                    <span className="font-semibold text-gray-900 block mt-0.5">
                      {med.duration || 'As directed'}
                    </span>
                  </div>

                  <div className="p-2 bg-gray-50 rounded-lg">
                    <span className="text-[10px] font-medium text-gray-400 block uppercase">
                      Timing
                    </span>
                    <span className="font-semibold text-gray-900 block mt-0.5">
                      {med.timing || 'As directed'}
                    </span>
                  </div>
                </div>

                {/* Warnings / Flags */}
                {hasFlags && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                    <span className="font-bold block">⚠️ Caution:</span>
                    <ul className="list-disc list-inside space-y-0.5 pl-1">
                      {med.unresolvedFlags.map((flag, fIdx) => (
                        <li key={fIdx}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* General Advice from Doctor */}
      {explanation?.generalAdviceExplanation && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-2">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
            {t('doctorAdvice')}
          </span>
          <p className="text-xs text-gray-800 leading-relaxed">
            {explanation.generalAdviceExplanation}
          </p>
        </div>
      )}

      {/* Technical Audit Footer */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 text-[11px] text-gray-500 flex flex-wrap justify-between items-center gap-2">
        <div>
          <span className="font-semibold text-gray-700">Explanation Engine:</span>{' '}
          {explanation?.providerName || 'RuleBased-Multilingual-Engine'} ({explanation?.modelName || 'clinical-multilingual-v1'})
        </div>
        <div>
          <span className="font-semibold text-gray-700">Generated At:</span>{' '}
          {explanation?.generatedAt ? new Date(explanation.generatedAt).toLocaleString() : '—'}
        </div>
      </div>

      {/* Original Document Modal */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">Original Prescription Document</h3>
              <button
                type="button"
                onClick={() => setShowDocModal(false)}
                className="text-gray-400 hover:text-gray-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-auto flex-1 flex justify-center bg-black/5 p-3 rounded-xl">
              <img
                src={blobUrl}
                alt="Prescription Document"
                className="max-h-[70vh] w-auto object-contain rounded-lg shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
