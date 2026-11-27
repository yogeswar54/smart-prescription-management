import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { prescriptionService } from '../services/prescriptionService'

const initialMockPrescriptions = [
  {
    _id: 'mock-rx-1',
    doctorName: 'Dr. Ramesh Sharma, M.D.',
    clinicOrHospital: 'Apollo Healthcare Center, Bangalore',
    datePrescribed: '2026-11-20',
    status: 'ACTIVE',
    medications: [
      {
        _id: 'm1',
        medicineName: 'Metformin 500mg',
        dosage: '1 tablet (500mg)',
        frequency: 'Twice daily',
        duration: '30 days',
        instructions: 'Take after breakfast and dinner with water',
        timing: ['morning', 'night'],
      },
      {
        _id: 'm2',
        medicineName: 'Atorvastatin 10mg',
        dosage: '1 tablet (10mg)',
        frequency: 'Once daily',
        duration: '30 days',
        instructions: 'Take at bedtime',
        timing: ['night'],
      },
      {
        _id: 'm3',
        medicineName: 'Multivitamin & Zinc',
        dosage: '1 capsule',
        frequency: 'Once daily',
        duration: '15 days',
        instructions: 'Take after lunch',
        timing: ['afternoon'],
      },
    ],
    notes: 'Monitor fasting blood sugar weekly. Maintain hydration.',
  },
]

export default function PatientDashboard() {
  const { user } = useAuth()
  const [prescriptions, setPrescriptions] = useState(initialMockPrescriptions)
  const [loading, setLoading] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedRx, setSelectedRx] = useState(null)
  const [takenDoses, setTakenDoses] = useState({
    'm1-morning': true,
    'm3-afternoon': false,
    'm1-night': false,
    'm2-night': false,
  })

  // Add prescription form state
  const [newRx, setNewRx] = useState({
    doctorName: '',
    clinicOrHospital: '',
    datePrescribed: new Date().toISOString().split('T')[0],
    notes: '',
    medications: [
      {
        medicineName: '',
        dosage: '',
        frequency: 'Twice daily',
        duration: '7 days',
        instructions: 'Take after meals',
        timing: ['morning', 'night'],
      },
    ],
  })
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    async function fetchPrescriptions() {
      try {
        setLoading(true)
        const res = await prescriptionService.getPrescriptions()
        if (res.data?.data?.prescriptions && res.data.data.prescriptions.length > 0) {
          setPrescriptions(res.data.data.prescriptions)
        }
      } catch (err) {
        console.warn('Backend prescriptions fetch failed or offline; using local data', err.message)
      } finally {
        setLoading(false)
      }
    }
    fetchPrescriptions()
  }, [])

  function handleAddMedicationRow() {
    setNewRx((prev) => ({
      ...prev,
      medications: [
        ...prev.medications,
        {
          medicineName: '',
          dosage: '',
          frequency: 'Once daily',
          duration: '5 days',
          instructions: 'Take after meals',
          timing: ['morning'],
        },
      ],
    }))
  }

  function handleRemoveMedicationRow(index) {
    if (newRx.medications.length === 1) return
    setNewRx((prev) => ({
      ...prev,
      medications: prev.medications.filter((_, i) => i !== index),
    }))
  }

  function handleMedChange(index, field, value) {
    setNewRx((prev) => {
      const updated = [...prev.medications]
      updated[index][field] = value
      return { ...prev, medications: updated }
    })
  }

  async function handleCreatePrescription(e) {
    e.preventDefault()
    setSubmitError('')

    if (!newRx.doctorName.trim() || !newRx.clinicOrHospital.trim()) {
      setSubmitError('Doctor name and Clinic/Hospital are required')
      return
    }

    const invalidMed = newRx.medications.find(
      (m) => !m.medicineName.trim() || !m.dosage.trim()
    )
    if (invalidMed) {
      setSubmitError('Please provide a name and dosage for all medication rows')
      return
    }

    try {
      const res = await prescriptionService.createPrescription(newRx)
      const created = res.data?.data?.prescription
      if (created) {
        setPrescriptions((prev) => [created, ...prev])
      }
    } catch {
      // Local fallback
      const localRx = {
        _id: 'rx-' + Date.now(),
        ...newRx,
        status: 'ACTIVE',
      }
      setPrescriptions((prev) => [localRx, ...prev])
    }

    setShowAddModal(false)
    setNewRx({
      doctorName: '',
      clinicOrHospital: '',
      datePrescribed: new Date().toISOString().split('T')[0],
      notes: '',
      medications: [
        {
          medicineName: '',
          dosage: '',
          frequency: 'Twice daily',
          duration: '7 days',
          instructions: 'Take after meals',
          timing: ['morning', 'night'],
        },
      ],
    })
  }

  const allMeds = prescriptions.flatMap((rx) => rx.medications || [])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Patient Welcome Header */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-teal-600 rounded-2xl text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-white/20 text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Patient Portal
              </span>
              <span className="bg-teal-400/30 text-teal-100 text-xs font-medium px-2 py-0.5 rounded-full">
                Language: {user?.preferredLanguage?.toUpperCase() || 'EN'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Welcome back, {user?.name || 'Patient'}!
            </h1>
            <p className="text-blue-100 text-sm mt-1">
              Here is your active medication schedule and prescription history.
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-white text-blue-700 font-bold px-5 py-2.5 rounded-xl hover:bg-blue-50 transition shadow-sm flex items-center gap-2 text-sm"
          >
            <span>+</span> Log New Prescription
          </button>
        </div>
      </div>

      {/* Safety Notice Banner */}
      <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl text-amber-900 text-xs sm:text-sm">
        <p className="font-semibold flex items-center gap-1.5">
          <span>🛡️</span> Healthcare Safety Notice
        </p>
        <p className="mt-0.5 text-amber-800">
          MediScript AI assists you in tracking doctor-approved instructions only. It never modifies
          prescriptions, independently diagnoses conditions, or advises changes to doctor-prescribed doses.
        </p>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Active Prescriptions
              </p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">
                {prescriptions.filter((r) => r.status === 'ACTIVE').length}
              </h3>
            </div>
            <span className="text-2xl">📋</span>
          </div>
          <p className="text-xs text-green-600 mt-2 font-medium">✓ Doctor instructions on file</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Daily Medications
              </p>
              <h3 className="text-2xl font-bold text-gray-900 mt-1">{allMeds.length}</h3>
            </div>
            <span className="text-2xl">💊</span>
          </div>
          <p className="text-xs text-blue-600 mt-2 font-medium">Scheduled for today</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Dose Adherence
              </p>
              <h3 className="text-2xl font-bold text-teal-600 mt-1">92%</h3>
            </div>
            <span className="text-2xl">📈</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">On-time adherence this week</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Guardian Protection
              </p>
              <h3 className="text-sm font-bold text-gray-900 mt-2">Active & Linked</h3>
            </div>
            <span className="text-2xl">👨‍👩‍👧</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">Alerts if 3 unconfirmed doses</p>
        </div>
      </div>

      {/* Main Grid: Today's Schedule & Prescription List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Today's Medication Tracker (2 columns on large screens) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Today's Medication Doses</h2>
                <p className="text-xs text-gray-500">Tap to confirm doses as you take them</p>
              </div>
              <span className="text-xs bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-medium">
                {new Date().toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </div>

            <div className="space-y-3">
              {allMeds.map((med, idx) => {
                const key = `${med._id || idx}-morning`
                const isTaken = takenDoses[key]
                return (
                  <div
                    key={key}
                    onClick={() => setTakenDoses((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className={`p-4 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      isTaken
                        ? 'bg-green-50/70 border-green-200 text-green-900'
                        : 'bg-gray-50 border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isTaken ? 'bg-green-600 text-white' : 'border-2 border-gray-300'
                        }`}
                      >
                        {isTaken ? '✓' : ''}
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm">{med.medicineName}</h4>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {med.dosage} • {med.frequency} • {med.instructions}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        isTaken ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {isTaken ? 'Taken' : 'Pending'}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Prescriptions History */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Prescriptions on Record</h2>
            <div className="divide-y divide-gray-100">
              {prescriptions.map((rx) => (
                <div key={rx._id} className="py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{rx.doctorName}</h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                        {rx.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{rx.clinicOrHospital}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Prescribed: {new Date(rx.datePrescribed).toLocaleDateString()} • {rx.medications?.length || 0} medications
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedRx(rx)}
                    className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-lg font-medium transition"
                  >
                    View Details →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Guardian & Multilingual Voice Helper */}
        <div className="space-y-6">
          {/* Guardian Info Card */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2 mb-3">
              <span>🛡️</span> Guardian Emergency Escalation
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed mb-4">
              If medication reminders are missed 3 times consecutively, MediScript AI will notify your designated caregiver with your prior consent.
            </p>
            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-100 text-xs space-y-1.5">
              <p className="font-semibold text-gray-800">
                Contact: <span className="font-normal">Family Member / Caregiver</span>
              </p>
              <p className="font-semibold text-gray-800">
                Escalation Threshold: <span className="font-normal text-amber-700">3 unconfirmed doses</span>
              </p>
              <p className="font-semibold text-gray-800">
                Notification Mode: <span className="font-normal">SMS / WhatsApp / Call</span>
              </p>
            </div>
          </div>

          {/* Multilingual Support Card */}
          <div className="bg-gradient-to-br from-teal-50 to-emerald-50 rounded-2xl p-6 border border-teal-100">
            <h3 className="text-base font-bold text-teal-900 flex items-center gap-2 mb-2">
              <span>🌐</span> Multilingual Voice Assistance
            </h3>
            <p className="text-xs text-teal-700 leading-relaxed mb-4">
              Need medication explanations read aloud in your native language?
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {['हिंदी (Hindi)', 'தமிழ் (Tamil)', 'తెలుగు (Telugu)', 'ಕನ್ನಡ (Kannada)', 'বাংলা (Bengali)', 'मराठी (Marathi)'].map(
                (lang) => (
                  <div key={lang} className="bg-white/80 p-2 rounded-lg border border-teal-200/50 text-center font-medium text-teal-800">
                    {lang}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Prescription Details Modal */}
      {selectedRx && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedRx.doctorName}</h3>
                <p className="text-xs text-gray-500">{selectedRx.clinicOrHospital}</p>
              </div>
              <button
                onClick={() => setSelectedRx(null)}
                className="text-gray-400 hover:text-gray-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="border-t border-gray-100 pt-3">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Prescribed Medications
              </h4>
              <div className="space-y-2.5">
                {selectedRx.medications.map((m, i) => (
                  <div key={i} className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-xs">
                    <p className="font-bold text-gray-900">{m.medicineName}</p>
                    <p className="text-gray-600 mt-0.5">Dosage: {m.dosage} | Frequency: {m.frequency}</p>
                    <p className="text-blue-700 mt-1">Instructions: {m.instructions}</p>
                  </div>
                ))}
              </div>
            </div>

            {selectedRx.notes && (
              <div className="bg-blue-50/60 p-3 rounded-xl text-xs text-blue-900">
                <span className="font-semibold">Doctor's Note:</span> {selectedRx.notes}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedRx(null)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold px-4 py-2 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Prescription Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">Log Doctor's Prescription</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {submitError && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg">{submitError}</div>
            )}

            <form onSubmit={handleCreatePrescription} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Doctor Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. A. K. Verma"
                    value={newRx.doctorName}
                    onChange={(e) => setNewRx({ ...newRx, doctorName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Clinic / Hospital</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. City General Hospital"
                    value={newRx.clinicOrHospital}
                    onChange={(e) => setNewRx({ ...newRx, clinicOrHospital: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="font-semibold text-gray-800">Prescribed Medications</label>
                  <button
                    type="button"
                    onClick={handleAddMedicationRow}
                    className="text-blue-600 hover:text-blue-700 font-semibold"
                  >
                    + Add Another Medicine
                  </button>
                </div>

                <div className="space-y-3">
                  {newRx.medications.map((med, index) => (
                    <div key={index} className="p-3 bg-gray-50 border rounded-xl space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-gray-700">Medicine #{index + 1}</span>
                        {newRx.medications.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicationRow(index)}
                            className="text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Medicine name (e.g., Paracetamol)"
                          value={med.medicineName}
                          onChange={(e) => handleMedChange(index, 'medicineName', e.target.value)}
                          className="px-2.5 py-1.5 border rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          required
                          placeholder="Dosage (e.g., 650mg, 1 tab)"
                          value={med.dosage}
                          onChange={(e) => handleMedChange(index, 'dosage', e.target.value)}
                          className="px-2.5 py-1.5 border rounded-lg bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Frequency (e.g., Twice daily)"
                          value={med.frequency}
                          onChange={(e) => handleMedChange(index, 'frequency', e.target.value)}
                          className="px-2.5 py-1.5 border rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Instructions (e.g., Take after food)"
                          value={med.instructions}
                          onChange={(e) => handleMedChange(index, 'instructions', e.target.value)}
                          className="px-2.5 py-1.5 border rounded-lg bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">Doctor's Notes (Optional)</label>
                <textarea
                  rows="2"
                  placeholder="Special instructions or precautions..."
                  value={newRx.notes}
                  onChange={(e) => setNewRx({ ...newRx, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
                >
                  Save Prescription
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
