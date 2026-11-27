import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuth()

  async function handleLogout() {
    await logout()
    navigate('/auth/login')
  }

  const navLinks = [
    { label: 'Home', path: '/' },
    ...(isAuthenticated && user?.role === 'PATIENT'
      ? [{ label: 'My Prescriptions', path: '/patient/dashboard' }]
      : []),
    ...(isAuthenticated && (user?.role === 'PHARMACY' || user?.role === 'ADMIN')
      ? [{ label: 'Pharmacy Queue', path: '/pharmacy/dashboard' }]
      : []),
    ...(isAuthenticated && user?.role === 'ADMIN'
      ? [{ label: 'Admin Console', path: '/admin/dashboard' }]
      : []),
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Navbar */}
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40" aria-label="Main navigation">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-tr from-blue-700 to-teal-500 rounded-xl flex items-center justify-center shadow-sm">
                <span className="text-white text-base font-black">MS</span>
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold text-gray-900 leading-tight">
                  MediScript <span className="text-teal-600">AI</span>
                </span>
                <span className="text-[10px] text-gray-400 font-medium -mt-0.5">
                  Prescription Intelligence
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`text-sm font-semibold transition-colors ${
                    location.pathname === link.path
                      ? 'text-blue-600 border-b-2 border-blue-600 pb-1'
                      : 'text-gray-600 hover:text-blue-600'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Desktop Auth Controls */}
            <div className="hidden md:flex items-center gap-3">
              {isAuthenticated ? (
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-800 leading-tight">{user?.name}</p>
                    <span className="text-[10px] px-2 py-0.2 rounded-full font-semibold uppercase tracking-wider bg-blue-100 text-blue-800">
                      {user?.role}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="text-xs font-semibold text-gray-600 hover:text-red-600 bg-gray-100 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/auth/login"
                    className="text-xs font-semibold text-gray-700 hover:text-blue-600 px-3 py-2 rounded-lg transition"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/auth/register/patient"
                    className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg transition shadow-sm"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
            >
              <div className="w-5 h-0.5 bg-gray-600 mb-1" />
              <div className="w-5 h-0.5 bg-gray-600 mb-1" />
              <div className="w-5 h-0.5 bg-gray-600" />
            </button>
          </div>

          {/* Mobile menu */}
          {menuOpen && (
            <div className="md:hidden border-t border-gray-100 py-3 space-y-2">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMenuOpen(false)}
                  className={`block px-3 py-2 text-sm font-medium rounded-lg ${
                    location.pathname === link.path
                      ? 'text-blue-600 bg-blue-50'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {link.label}
                </Link>
              ))}

              <div className="pt-2 border-t border-gray-100">
                {isAuthenticated ? (
                  <div className="px-3 py-2 flex justify-between items-center">
                    <div>
                      <p className="text-xs font-bold text-gray-800">{user?.name}</p>
                      <span className="text-[10px] uppercase font-semibold text-blue-600">
                        {user?.role}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setMenuOpen(false)
                        handleLogout()
                      }}
                      className="text-xs text-red-600 font-semibold"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 px-3 pt-1">
                    <Link
                      to="/auth/login"
                      onClick={() => setMenuOpen(false)}
                      className="text-center text-xs font-semibold text-gray-700 py-2 border rounded-lg"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/auth/register/patient"
                      onClick={() => setMenuOpen(false)}
                      className="text-center text-xs font-semibold bg-blue-600 text-white py-2 rounded-lg"
                    >
                      Create Account
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Page content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 text-center py-6 text-xs border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <p>© 2026 MediScript AI — AI-Powered Multilingual Prescription Intelligence Platform</p>
          <p className="text-gray-500">
            For healthcare assistance only. Never diagnoses, prescribes, or modifies treatments.
          </p>
        </div>
      </footer>
    </div>
  )
}
