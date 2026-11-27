import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import { prescriptionService } from '../../services/prescriptionService'

export default function PrescriptionAnalysis() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [activeTab, setActiveTab] = useState('medicines') // 'medicines', 'details', 'ocr', 'document'
  const [blobUrl, setBlobUrl] = useState('')
  const [loadingBlob, setLoadingBlob] = useState(false)

  useEffect(() => {
    let currentBlob = null

    async function fetchData() {
      try {
        setLoading(true)
        setError('')
        const res = await prescriptionService.getPrescriptionAnalysis(id)
        setAnalysis(res.data.data)

        // Fetched successfully

        // Also fetch file blob for side-by-side verification
        setLoadingBlob(true)
        const fileRes = await prescriptionService.getPrescriptionFileBlob(id, false)
        const url = URL.createObjectURL(fileRes.data)
        currentBlob = url
        setBlobUrl(url)
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load prescription analysis.')
      } finally {
        setLoading(false)
        setLoadingBlob(false)
      }
    }

    if (id) {
      fetchData()
    }

    return () => {
      if (currentBlob) {
        URL.revokeObjectURL(currentBlob)
      }
    }
  }, [id])

  async function handleTriggerAnalysis() {
    try {
      setAnalyzing(true)
      setError('')
      const res = await prescriptionService.analyzePrescription(id)
      setAnalysis(res.data.data)
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Prescription intelligence analysis failed. Please verify that the AI service is running.'
      )
    } finally {
      setAnalyzing(false)
    }
  }

  if (loading) {
    return <LoadingState message="Loading AI analysis & document…" />
  }

  if (error && !analysis) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          title="Analysis Not Available"
          message={error}
          onRetry={handleTriggerAnalysis}
        />
        <div className="mt-4 text-center">
          <Link
            to={`/patient/prescriptions/${id}`}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            ← Back to Prescription Details
          </Link>
        </div>
      </div>
    )
  }

  const isPdf =
    analysis?.mimeType === 'application/pdf' ||
    (analysis?.originalFileName && analysis.originalFileName.toLowerCase().endsWith('.pdf'))

  const isReviewRequired = analysis?.reviewRequired || analysis?.processingStatus === 'REVIEW_REQUIRED'
  const medicines = analysis?.extractedMedicines || []
  const details = analysis?.prescriptionDetails || {}
  const ocrResult = analysis?.ocrResult || {}

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <PageHeader
        title="AI Prescription Intelligence"
        subtitle={`Preliminary extraction results for "${analysis?.title || 'Prescription'}"`}
        badge={
          isReviewRequired
            ? 'Review Required'
            : analysis?.processingStatus === 'EXTRACTION_COMPLETED'
            ? 'Extraction Complete'
            : analysis?.processingStatus || 'Status'
        }
        badgeColor={
          isReviewRequired
            ? 'bg-amber-100 text-amber-800'
            : analysis?.processingStatus === 'EXTRACTION_COMPLETED'
            ? 'bg-emerald-100 text-emerald-800'
            : 'bg-blue-100 text-blue-800'
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerAnalysis}
              disabled={analyzing}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              {analyzing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Analyzing with AI…</span>
                </>
              ) : (
                <>
                  <span>⚡</span>
                  <span>Re-analyze</span>
                </>
              )}
            </button>
            <Link
              to={`/patient/prescriptions/${id}`}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              ← Back
            </Link>
          </div>
        }
      />

      {/* Healthcare Safety Disclaimer (Mandatory) */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
        <span className="text-xl leading-none mt-0.5">⚠️</span>
        <div className="space-y-1">
          <p className="font-bold text-amber-950">
            Important Healthcare Disclaimer & Clinical Safety Notice
          </p>
          <p className="text-amber-800 leading-relaxed">
            {analysis?.disclaimer ||
              'AI-extracted information may contain errors. Always verify prescription details with your doctor or pharmacist before following them. This is preliminary assistance and not confirmed medical advice.'}
          </p>
        </div>
      </div>

      {/* Review Required Warning Banner */}
      {isReviewRequired && analysis?.reviewReasons?.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-2 shadow-xs">
          <div className="flex items-center gap-2 font-bold text-rose-950">
            <span>🔍</span>
            <span>Manual Review Advised for This Prescription:</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-rose-800 pl-2">
            {analysis.reviewReasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 gap-2">
        <button
          onClick={() => setActiveTab('medicines')}
          className={`pb-3 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 ${
            activeTab === 'medicines'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <span>💊</span> Extracted Medicines ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab('details')}
          className={`pb-3 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 ${
            activeTab === 'details'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <span>📋</span> Prescription Details
        </button>
        <button
          onClick={() => setActiveTab('ocr')}
          className={`pb-3 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 ${
            activeTab === 'ocr'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <span>📄</span> Raw OCR Text
        </button>
        <button
          onClick={() => setActiveTab('document')}
          className={`pb-3 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 ${
            activeTab === 'document'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          <span>🖼️</span> Original Document
        </button>
      </div>

      {/* Tab 1: Extracted Medicines */}
      {activeTab === 'medicines' && (
        <div className="space-y-4">
          {medicines.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-gray-100 text-gray-400 space-y-2">
              <span className="text-3xl block">🔍</span>
              <p className="text-sm font-semibold text-gray-600">
                No medications were identified in this document.
              </p>
              <p className="text-xs">
                Ensure the prescription contains readable handwriting or typed medicine lines, then click Re-analyze.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {medicines.map((med, idx) => {
                const nameVal = med.medicineName?.value || 'Unidentified Medicine'
                const isNameUnclear = med.medicineName?.status === 'UNCLEAR'
                const needsMedReview = med.needsReview || isNameUnclear

                return (
                  <div
                    key={idx}
                    className={`bg-white rounded-2xl border p-5 space-y-4 shadow-xs transition hover:shadow-md ${
                      needsMedReview ? 'border-amber-200 bg-amber-50/10' : 'border-gray-100'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2 border-b border-gray-100 pb-3">
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                          Medicine #{idx + 1}
                        </span>
                        <h4 className="text-base font-extrabold text-gray-900 flex items-center gap-2 mt-0.5">
                          {nameVal}
                          {isNameUnclear && (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md text-[10px] font-bold">
                              Unclear
                            </span>
                          )}
                        </h4>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          med.medicineName?.confidence >= 0.8
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {med.medicineName?.confidence
                          ? `${Math.round(med.medicineName.confidence * 100)}% Conf.`
                          : 'Rule-based'}
                      </span>
                    </div>

                    {/* Medicine Fields Grid */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Strength
                        </span>
                        <span
                          className={`font-semibold block mt-0.5 ${
                            med.strength?.value ? 'text-gray-900' : 'text-gray-400 italic'
                          }`}
                        >
                          {med.strength?.value || 'Not specified'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Dosage
                        </span>
                        <span
                          className={`font-semibold block mt-0.5 ${
                            med.dosage?.value ? 'text-gray-900' : 'text-gray-400 italic'
                          }`}
                        >
                          {med.dosage?.value || 'Not specified'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Frequency
                        </span>
                        <span
                          className={`font-semibold block mt-0.5 ${
                            med.frequency?.value ? 'text-blue-700' : 'text-gray-400 italic'
                          }`}
                        >
                          {med.frequency?.value || 'Not specified'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Duration
                        </span>
                        <span
                          className={`font-semibold block mt-0.5 ${
                            med.duration?.value ? 'text-gray-900' : 'text-gray-400 italic'
                          }`}
                        >
                          {med.duration?.value || 'Not specified'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Route
                        </span>
                        <span className="font-semibold text-gray-800 block mt-0.5">
                          {med.route?.value || 'Oral'}
                        </span>
                      </div>

                      <div>
                        <span className="text-gray-400 font-medium block text-[10px] uppercase">
                          Timing
                        </span>
                        <span
                          className={`font-semibold block mt-0.5 ${
                            med.timing?.value ? 'text-gray-900' : 'text-gray-400 italic'
                          }`}
                        >
                          {med.timing?.value || 'Not specified'}
                        </span>
                      </div>
                    </div>

                    {/* Source Text / Reason */}
                    {med.rawText && (
                      <div className="pt-2 border-t border-gray-100 text-[11px] text-gray-500">
                        <span className="font-medium text-gray-400 block text-[10px] uppercase mb-0.5">
                          Source Line:
                        </span>
                        <code className="bg-gray-50 px-2 py-1 rounded block text-gray-700 truncate">
                          {med.rawText}
                        </code>
                      </div>
                    )}

                    {med.reviewReason && (
                      <div className="p-2 rounded-lg bg-amber-50 text-[11px] text-amber-800 font-medium flex items-center gap-1.5">
                        <span>⚠️</span>
                        <span>{med.reviewReason}</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Prescription Details */}
      {activeTab === 'details' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4 shadow-xs">
          <h3 className="text-sm font-bold text-gray-900 pb-2 border-b border-gray-100">
            Prescription Header Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-gray-50 rounded-xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">Doctor Name</span>
              <span className="font-bold text-gray-900 text-sm block mt-0.5">
                {details.doctorName?.value || 'Not identified in document'}
              </span>
              {details.doctorName?.sourceText && (
                <span className="text-[10px] text-gray-400 block mt-1">
                  Source: "{details.doctorName.sourceText}"
                </span>
              )}
            </div>

            <div className="p-3 bg-gray-50 rounded-xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">
                Hospital / Clinic
              </span>
              <span className="font-bold text-gray-900 text-sm block mt-0.5">
                {details.clinicOrHospital?.value || 'Not identified in document'}
              </span>
            </div>

            <div className="p-3 bg-gray-50 rounded-xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">
                Prescription Date
              </span>
              <span className="font-bold text-gray-900 text-sm block mt-0.5">
                {details.prescriptionDate?.value || 'Not identified in document'}
              </span>
            </div>

            <div className="p-3 bg-gray-50 rounded-xl">
              <span className="text-[10px] font-bold text-gray-400 uppercase block">Patient Name</span>
              <span className="font-bold text-gray-900 text-sm block mt-0.5">
                {details.patientName?.value || 'Not identified in document'}
              </span>
            </div>
          </div>

          {details.generalInstructions?.value && (
            <div className="pt-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase block mb-1">
                General Instructions & Advice
              </span>
              <p className="text-xs text-gray-800 bg-gray-50 p-3 rounded-xl border border-gray-100 leading-relaxed">
                {details.generalInstructions.value}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Raw OCR Text */}
      {activeTab === 'ocr' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4 shadow-xs">
          <div className="flex justify-between items-center pb-2 border-b border-gray-100">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Optical Character Recognition Output</h3>
              <p className="text-[11px] text-gray-500">
                Engine: {ocrResult.engine || 'Auto'} • Average Confidence:{' '}
                {Math.round((ocrResult.averageConfidence || 0) * 100)}%
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
              {ocrResult.pages?.length || 1} Page(s)
            </span>
          </div>

          {ocrResult.pages && ocrResult.pages.length > 0 ? (
            <div className="space-y-4">
              {ocrResult.pages.map((page, pIdx) => (
                <div key={pIdx} className="space-y-2 border-b border-gray-100 pb-4 last:border-0">
                  <span className="text-xs font-bold text-blue-600 block">
                    Page {page.pageNumber || pIdx + 1}
                  </span>
                  <pre className="p-3 bg-gray-50 rounded-xl text-xs font-mono text-gray-800 whitespace-pre-wrap leading-relaxed border border-gray-100">
                    {page.text || 'No text detected on this page.'}
                  </pre>
                </div>
              ))}
            </div>
          ) : (
            <pre className="p-4 bg-gray-50 rounded-xl text-xs font-mono text-gray-800 whitespace-pre-wrap leading-relaxed">
              {ocrResult.fullText || 'No OCR text available.'}
            </pre>
          )}
        </div>
      )}

      {/* Tab 4: Original Document Preview */}
      {activeTab === 'document' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4 shadow-xs">
          <div className="flex justify-between items-center pb-2 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900">Uploaded Prescription Document</h3>
            <span className="text-xs text-gray-500">{analysis?.originalFileName}</span>
          </div>

          {loadingBlob ? (
            <div className="py-20 text-center text-xs text-gray-400">Loading document preview…</div>
          ) : isPdf ? (
            <object data={blobUrl} type="application/pdf" className="w-full h-[650px] rounded-xl border">
              <p className="p-4 text-xs text-gray-500">PDF preview not supported directly in browser.</p>
            </object>
          ) : (
            <div className="flex justify-center bg-black/5 p-4 rounded-xl">
              <img
                src={blobUrl}
                alt="Original Prescription"
                className="max-h-[650px] w-auto object-contain rounded-lg shadow-sm"
              />
            </div>
          )}
        </div>
      )}

      {/* Processing Metadata Footer */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 text-[11px] text-gray-500 flex flex-wrap justify-between items-center gap-2">
        <div>
          <span className="font-semibold text-gray-700">AI Provider:</span>{' '}
          {analysis?.providerName || 'Rule-Based'} ({analysis?.modelName || 'default'})
        </div>
        <div>
          <span className="font-semibold text-gray-700">Processed At:</span>{' '}
          {analysis?.processingCompletedAt
            ? new Date(analysis.processingCompletedAt).toLocaleString()
            : '—'}
        </div>
      </div>
    </div>
  )
}
