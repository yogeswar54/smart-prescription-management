import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authService } from '../../services/authService'

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'te', label: 'Telugu' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ta', label: 'Tamil' },
  { value: 'kn', label: 'Kannada' },
  { value: 'ml', label: 'Malayalam' },
]

const PASSWORD_RULES =
  'At least 8 characters, one uppercase letter, one lowercase letter, and one number.'

export default function PatientRegister() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    preferredLanguage: 'en',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setServerError('')
  }

  function validate() {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Full name is required'
    else if (form.name.trim().length < 2) errs.name = 'Name must be at least 2 characters'
    if (!form.email.trim()) errs.email = 'Email is required'
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address'
    if (form.phone && !/^\+?[1-9]\d{6,14}$/.test(form.phone))
      errs.phone = 'Enter a valid phone number'
    if (!form.password) errs.password = 'Password is required'
    else if (form.password.length < 8) errs.password = 'Password must be at least 8 characters'
    else if (!/[A-Z]/.test(form.password)) errs.password = 'Password needs an uppercase letter'
    else if (!/[a-z]/.test(form.password)) errs.password = 'Password needs a lowercase letter'
    else if (!/[0-9]/.test(form.password)) errs.password = 'Password needs a number'
    if (!form.confirmPassword) errs.confirmPassword = 'Please confirm your password'
    else if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) return setErrors(errs)

    setLoading(true)
    setServerError('')
    try {
      await authService.registerPatient({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        confirmPassword: form.confirmPassword,
        preferredLanguage: form.preferredLanguage,
      })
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
        setServerError(data?.message || 'Registration failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8 text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Account created!</h2>
          <p className="text-gray-600 text-sm mb-6">
            Your patient account has been created successfully. You can now log in.
          </p>
          <button
            onClick={() => navigate('/auth/login')}
            className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4 py-8">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex w-14 h-14 bg-blue-600 rounded-2xl items-center justify-center mb-3">
            <span className="text-white text-xl font-bold">MS</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Create patient account</h1>
          <p className="text-gray-500 text-sm mt-1">MediScript AI — Patient Registration</p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Name */}
          <FormField label="Full name" error={errors.name}>
            <input
              name="name" type="text" autoComplete="name"
              value={form.name} onChange={handleChange}
              className={inputClass(errors.name)} placeholder="Ravi Kumar"
            />
          </FormField>

          {/* Email */}
          <FormField label="Email address" error={errors.email}>
            <input
              name="email" type="email" autoComplete="email"
              value={form.email} onChange={handleChange}
              className={inputClass(errors.email)} placeholder="ravi@example.com"
            />
          </FormField>

          {/* Phone */}
          <FormField label="Phone number (optional)" error={errors.phone}>
            <input
              name="phone" type="tel" autoComplete="tel"
              value={form.phone} onChange={handleChange}
              className={inputClass(errors.phone)} placeholder="+91 98765 43210"
            />
          </FormField>

          {/* Preferred language */}
          <FormField label="Preferred language" error={errors.preferredLanguage}>
            <select
              name="preferredLanguage"
              value={form.preferredLanguage} onChange={handleChange}
              className={inputClass(errors.preferredLanguage)}
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </FormField>

          {/* Password */}
          <FormField label="Password" error={errors.password} hint={PASSWORD_RULES}>
            <input
              name="password" type="password" autoComplete="new-password"
              value={form.password} onChange={handleChange}
              className={inputClass(errors.password)} placeholder="••••••••"
            />
          </FormField>

          {/* Confirm password */}
          <FormField label="Confirm password" error={errors.confirmPassword}>
            <input
              name="confirmPassword" type="password" autoComplete="new-password"
              value={form.confirmPassword} onChange={handleChange}
              className={inputClass(errors.confirmPassword)} placeholder="••••••••"
            />
          </FormField>

          <button
            type="submit" disabled={loading}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/auth/login" className="text-blue-600 hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

// ----- Helper components -----

function inputClass(hasError) {
  return `w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
    hasError ? 'border-red-400 bg-red-50' : 'border-gray-300'
  }`
}

function FormField({ label, error, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {hint && !error && <p className="text-gray-400 text-xs mt-1">{hint}</p>}
      {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
    </div>
  )
}
