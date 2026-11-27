import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authService } from '../../services/authService'

const PASSWORD_RULES =
  'At least 8 characters, one uppercase letter, one lowercase letter, and one number.'

export default function PharmacyRegister() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    pharmacyName: '',
    address: '',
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
    if (!form.pharmacyName.trim()) errs.pharmacyName = 'Pharmacy name is required'
    if (!form.name.trim()) errs.name = 'Contact person name is required'
    if (!form.email.trim()) errs.email = 'Email is required'
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address'
    if (form.phone && !/^\+?[1-9]\d{6,14}$/.test(form.phone))
      errs.phone = 'Enter a valid phone number'
    if (!form.address.trim()) errs.address = 'Address is required'
    else if (form.address.trim().length < 5) errs.address = 'Please enter a complete address'
    if (!form.password) errs.password = 'Password is required'
    else if (form.password.length < 8) errs.password = 'At least 8 characters required'
    else if (!/[A-Z]/.test(form.password)) errs.password = 'Needs an uppercase letter'
    else if (!/[a-z]/.test(form.password)) errs.password = 'Needs a lowercase letter'
    else if (!/[0-9]/.test(form.password)) errs.password = 'Needs a number'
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
      await authService.registerPharmacy({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        confirmPassword: form.confirmPassword,
        pharmacyName: form.pharmacyName.trim(),
        address: form.address.trim(),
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
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-teal-100 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8 text-center">
          <div className="text-5xl mb-4">🏥</div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Application submitted!</h2>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 text-left">
            <p className="text-amber-800 text-sm font-medium mb-1">⏳ Pending admin approval</p>
            <p className="text-amber-700 text-xs">
              Your pharmacy account has been created but requires administrator approval before you
              can log in. You will be notified once your account is approved.
            </p>
          </div>
          <button
            onClick={() => navigate('/auth/login')}
            className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-teal-100 flex items-center justify-center px-4 py-8">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex w-14 h-14 bg-teal-600 rounded-2xl items-center justify-center mb-3">
            <span className="text-white text-xl font-bold">🏥</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Register your pharmacy</h1>
          <p className="text-gray-500 text-sm mt-1">Your account will require admin approval</p>
        </div>

        {serverError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField label="Pharmacy name" error={errors.pharmacyName}>
            <input
              name="pharmacyName" type="text"
              value={form.pharmacyName} onChange={handleChange}
              className={inputClass(errors.pharmacyName)} placeholder="City Medicals"
            />
          </FormField>

          <FormField label="Contact person's name" error={errors.name}>
            <input
              name="name" type="text" autoComplete="name"
              value={form.name} onChange={handleChange}
              className={inputClass(errors.name)} placeholder="Dr. Priya Sharma"
            />
          </FormField>

          <FormField label="Email address" error={errors.email}>
            <input
              name="email" type="email" autoComplete="email"
              value={form.email} onChange={handleChange}
              className={inputClass(errors.email)} placeholder="pharmacy@example.com"
            />
          </FormField>

          <FormField label="Phone number (optional)" error={errors.phone}>
            <input
              name="phone" type="tel" autoComplete="tel"
              value={form.phone} onChange={handleChange}
              className={inputClass(errors.phone)} placeholder="+91 98765 43210"
            />
          </FormField>

          <FormField label="Pharmacy address" error={errors.address}>
            <textarea
              name="address" rows={2}
              value={form.address} onChange={handleChange}
              className={inputClass(errors.address)}
              placeholder="123 MG Road, Hyderabad, Telangana 500001"
            />
          </FormField>

          <FormField label="Password" error={errors.password} hint={PASSWORD_RULES}>
            <input
              name="password" type="password" autoComplete="new-password"
              value={form.password} onChange={handleChange}
              className={inputClass(errors.password)} placeholder="••••••••"
            />
          </FormField>

          <FormField label="Confirm password" error={errors.confirmPassword}>
            <input
              name="confirmPassword" type="password" autoComplete="new-password"
              value={form.confirmPassword} onChange={handleChange}
              className={inputClass(errors.confirmPassword)} placeholder="••••••••"
            />
          </FormField>

          <button
            type="submit" disabled={loading}
            className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {loading ? 'Submitting…' : 'Submit registration'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-600">
          Already registered?{' '}
          <Link to="/auth/login" className="text-blue-600 hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

function inputClass(hasError) {
  return `w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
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
