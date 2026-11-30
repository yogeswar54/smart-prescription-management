import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const ROLE_HOME = {
  PATIENT: '/patient/dashboard',
  PHARMACY: '/pharmacy/dashboard',
  DOCTOR: '/doctor/dashboard',
  ADMIN: '/admin/dashboard',
}

export default function Login() {
  const { login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleDemoLogin(role) {
    const demoUser = demoLogin(role)
    const dest = location.state?.from?.pathname || ROLE_HOME[demoUser.role] || '/'
    navigate(dest, { replace: true })
  }

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setServerError('')
  }

  function validate() {
    const errs = {}
    if (!form.email.trim()) errs.email = 'Email is required'
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email'
    if (!form.password) errs.password = 'Password is required'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) return setErrors(errs)

    setLoading(true)
    setServerError('')
    try {
      const user = await login(form.email.trim().toLowerCase(), form.password)
      // Redirect to where they came from, or to their role home
      const from = location.state?.from?.pathname || ROLE_HOME[user.role] || '/'
      navigate(from, { replace: true })
    } catch (err) {
      const msg =
        err?.response?.data?.message || 'Login failed. Please check your connection and try again.'
      setServerError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-14 h-14 bg-blue-600 rounded-2xl items-center justify-center mb-3">
            <span className="text-white text-xl font-bold">MS</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-gray-500 text-sm mt-1">Sign in to MediScript AI</p>
        </div>

        {/* Server error */}
        {serverError && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.email ? 'border-red-400 bg-red-50' : 'border-gray-300'
              }`}
              placeholder="you@example.com"
            />
            {errors.email && <p className="text-red-600 text-xs mt-1">{errors.email}</p>}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.password ? 'border-red-400 bg-red-50' : 'border-gray-300'
              }`}
              placeholder="••••••••"
            />
            {errors.password && <p className="text-red-600 text-xs mt-1">{errors.password}</p>}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Quick Demo Access (for college presentation and evaluation) */}
        <div className="mt-6 pt-5 border-t border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider text-center mb-3">
            Instant Demo Access
          </p>
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleDemoLogin('PATIENT')}
              className="py-1.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg transition text-center"
            >
              Patient
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('DOCTOR')}
              className="py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg transition text-center"
            >
              Doctor
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('PHARMACY')}
              className="py-1.5 px-2 bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold rounded-lg transition text-center"
            >
              Pharmacy
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('ADMIN')}
              className="py-1.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold rounded-lg transition text-center"
            >
              Admin
            </button>
          </div>
        </div>

        {/* Links */}
        <div className="mt-6 text-center space-y-2 text-sm text-gray-600">
          <p>
            New patient?{' '}
            <Link to="/auth/register/patient" className="text-blue-600 hover:underline font-medium">
              Create account
            </Link>
          </p>
          <p>
            Medical practitioner?{' '}
            <Link to="/auth/register/doctor" className="text-teal-700 hover:underline font-medium">
              Doctor registration
            </Link>
            {' · '}
            <Link to="/auth/login/doctor" className="text-teal-700 hover:underline font-medium">
              Doctor login
            </Link>
          </p>
          <p>
            Registering a pharmacy?{' '}
            <Link to="/auth/register/pharmacy" className="text-blue-600 hover:underline font-medium">
              Pharmacy sign-up
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
