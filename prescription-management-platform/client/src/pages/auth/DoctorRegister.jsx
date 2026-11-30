import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authService } from '../../services/authService'
import { useLanguage } from '../../context/LanguageContext'

export default function DoctorRegister() {
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    gender: '',
    medicalRegistrationNumber: '',
    qualification: '',
    specialization: '',
    yearsOfExperience: '',
    hospitalName: '',
    hospitalAddress: '',
    supportedConsultationModes: ['IN_PERSON', 'CHAT'],
  })
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setServerError('')
  }

  function toggleMode(mode) {
    setForm((prev) => {
      const exists = prev.supportedConsultationModes.includes(mode)
      const next = exists
        ? prev.supportedConsultationModes.filter((m) => m !== mode)
        : [...prev.supportedConsultationModes, mode]
      return { ...prev, supportedConsultationModes: next }
    })
  }

  function validate() {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Full name is required'
    if (!form.email.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Valid email is required'
    if (!form.phone.trim() || !/^\+?[1-9]\d{6,14}$/.test(form.phone)) errs.phone = 'Valid phone number is required'
    if (!form.medicalRegistrationNumber.trim()) errs.medicalRegistrationNumber = 'Medical registration number is required'
    if (!form.qualification.trim()) errs.qualification = 'Qualification is required'
    if (!form.specialization.trim()) errs.specialization = 'Specialization is required'
    if (form.yearsOfExperience === '' || Number(form.yearsOfExperience) < 0) errs.yearsOfExperience = 'Experience is required'
    if (!form.hospitalName.trim()) errs.hospitalName = 'Hospital or clinic name is required'
    if (!form.hospitalAddress.trim() || form.hospitalAddress.trim().length < 5) errs.hospitalAddress = 'Complete address is required'
    if (form.supportedConsultationModes.length === 0) errs.supportedConsultationModes = 'Select at least one consultation mode'
    if (!form.password || form.password.length < 8 || !/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      errs.password = 'Min 8 chars with uppercase, lowercase, and number'
    }
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) return setErrors(errs)

    try {
      setLoading(true)
      setServerError('')
      const formData = new FormData()
      Object.entries(form).forEach(([key, val]) => {
        if (key === 'supportedConsultationModes') {
          formData.append(key, JSON.stringify(val))
        } else {
          formData.append(key, String(val))
        }
      })
      files.forEach((f) => formData.append('documents', f))

      await authService.registerDoctor(formData)
      setSuccess(true)
    } catch (err) {
      const data = err?.response?.data
      if (data?.errors?.length) {
        const fieldErrors = {}
        data.errors.forEach(({ field, message }) => {
          fieldErrors[field] = message
        })
        setErrors(fieldErrors)
      } else {
        setServerError(data?.message || 'Doctor registration failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-teal-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8 text-center">
          <div className="text-5xl mb-4">🩺</div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            {t('doctorRegSubmitted') || 'Doctor Registration Submitted'}
          </h2>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-left">
            <p className="text-amber-800 text-sm font-semibold mb-1">⏳ PENDING_APPROVAL</p>
            <p className="text-amber-700 text-xs leading-relaxed">
              Your credentials and verification documents have been submitted for administrator review.
              You will be able to access consultations once approved.
            </p>
          </div>
          <button
            onClick={() => navigate('/auth/login/doctor')}
            className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition"
          >
            Go to Doctor Login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-teal-50 py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-lg p-8">
        <div className="text-center mb-6">
          <div className="inline-flex w-12 h-12 bg-teal-600 rounded-2xl items-center justify-center mb-2 text-white text-xl">
            🩺
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t('doctorRegisterTitle') || 'Doctor Registration'}</h1>
          <p className="text-xs text-gray-500 mt-1">
            {t('doctorRegisterSubtitle') || 'Register as a verified medical practitioner on MediScript AI'}
          </p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name *</label>
              <input name="name" value={form.name} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="Dr. Ananya Sharma" />
              {errors.name && <p className="text-red-600 text-[11px] mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address *</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="doctor@hospital.org" />
              {errors.email && <p className="text-red-600 text-[11px] mt-1">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number *</label>
              <input name="phone" value={form.phone} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="+919876543210" />
              {errors.phone && <p className="text-red-600 text-[11px] mt-1">{errors.phone}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Gender (Optional)</label>
              <select name="gender" value={form.gender} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm">
                <option value="">Select gender</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Medical Registration Number *</label>
              <input name="medicalRegistrationNumber" value={form.medicalRegistrationNumber} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="MCI-2020-12345" />
              {errors.medicalRegistrationNumber && <p className="text-red-600 text-[11px] mt-1">{errors.medicalRegistrationNumber}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Qualification *</label>
              <input name="qualification" value={form.qualification} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="MBBS, MD (General Medicine)" />
              {errors.qualification && <p className="text-red-600 text-[11px] mt-1">{errors.qualification}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Specialization *</label>
              <input name="specialization" value={form.specialization} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="General Medicine / Cardiology" />
              {errors.specialization && <p className="text-red-600 text-[11px] mt-1">{errors.specialization}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Years of Experience *</label>
              <input name="yearsOfExperience" type="number" min="0" value={form.yearsOfExperience} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="8" />
              {errors.yearsOfExperience && <p className="text-red-600 text-[11px] mt-1">{errors.yearsOfExperience}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Hospital / Clinic Name *</label>
              <input name="hospitalName" value={form.hospitalName} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="City Care Clinic" />
              {errors.hospitalName && <p className="text-red-600 text-[11px] mt-1">{errors.hospitalName}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Hospital / Clinic Address *</label>
              <input name="hospitalAddress" value={form.hospitalAddress} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" placeholder="12 MG Road, Hyderabad" />
              {errors.hospitalAddress && <p className="text-red-600 text-[11px] mt-1">{errors.hospitalAddress}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-2">Supported Consultation Modes *</label>
            <div className="flex gap-4">
              {['IN_PERSON', 'CHAT'].map((mode) => (
                <label key={mode} className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.supportedConsultationModes.includes(mode)}
                    onChange={() => toggleMode(mode)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600"
                  />
                  {mode === 'IN_PERSON' ? 'In-Person Consultation' : 'Chat Consultation'}
                </label>
              ))}
            </div>
            {errors.supportedConsultationModes && <p className="text-red-600 text-[11px] mt-1">{errors.supportedConsultationModes}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Verification Documents (Registration / Qualification Certificates — PDF, JPG, PNG, max 3 files)
            </label>
            <input
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
              className="w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password *</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
              {errors.password && <p className="text-red-600 text-[11px] mt-1">{errors.password}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Confirm Password *</label>
              <input name="confirmPassword" type="password" value={form.confirmPassword} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
              {errors.confirmPassword && <p className="text-red-600 text-[11px] mt-1">{errors.confirmPassword}</p>}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl transition disabled:opacity-50"
          >
            {loading ? 'Submitting Application...' : 'Submit Doctor Registration'}
          </button>

          <p className="text-center text-xs text-gray-500">
            Already registered as a doctor?{' '}
            <Link to="/auth/login/doctor" className="text-blue-600 font-semibold hover:underline">
              Doctor Sign In
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
