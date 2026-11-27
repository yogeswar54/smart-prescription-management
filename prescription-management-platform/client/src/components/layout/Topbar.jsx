import { useState, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Topbar({ onMenuToggle }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const dropdownRef = useRef(null)
  const notificationRef = useRef(null)

  // Derive human-readable page name from path
  const pathParts = location.pathname.split('/').filter(Boolean)
  const currentPage =
    pathParts.length > 1
      ? pathParts[1].charAt(0).toUpperCase() + pathParts[1].slice(1)
      : 'Overview'

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setNotificationOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function handleLogout() {
    await logout()
    navigate('/auth/login', { replace: true })
  }

  const profilePath =
    user?.role === 'ADMIN'
      ? '/admin/profile'
      : user?.role === 'PHARMACY'
      ? '/pharmacy/profile'
      : '/patient/profile'

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Mobile hamburger & Breadcrumb */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuToggle}
          className="lg:hidden p-2 rounded-xl text-gray-600 hover:bg-gray-100"
          aria-label="Toggle navigation"
        >
          <div className="w-5 h-0.5 bg-gray-600 mb-1" />
          <div className="w-5 h-0.5 bg-gray-600 mb-1" />
          <div className="w-5 h-0.5 bg-gray-600" />
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-gray-400 capitalize">{user?.role?.toLowerCase()}</span>
          <span className="text-gray-300">/</span>
          <span className="font-bold text-gray-800 capitalize">{currentPage}</span>
        </div>
      </div>

      {/* Right: Notification placeholder & Profile dropdown */}
      <div className="flex items-center gap-3">
        {/* Language preference indicator */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100 text-[11px] font-semibold text-gray-600">
          <span>🌐</span>
          <span>{user?.preferredLanguage ? user.preferredLanguage.toUpperCase() : 'EN'}</span>
        </div>

        {/* Notifications Icon (UI placeholder for future phase alerts) */}
        <div className="relative" ref={notificationRef}>
          <button
            onClick={() => setNotificationOpen(!notificationOpen)}
            title="Notifications"
            className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-100 flex items-center justify-center text-gray-600 transition"
          >
            <span>🔔</span>
          </button>

          {notificationOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-lg border border-gray-100 p-4 z-50 animate-in fade-in zoom-in-95">
              <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-100">
                <span className="text-xs font-bold text-gray-800">Notifications</span>
                <span className="text-[10px] text-gray-400 font-medium">0 unread</span>
              </div>
              <p className="text-xs text-gray-500 text-center py-4">
                No active notifications. Dose reminders and alerts will appear here.
              </p>
            </div>
          )}
        </div>

        {/* User Profile dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-50 transition"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="hidden md:block text-left text-xs">
              <p className="font-bold text-gray-800 leading-tight truncate max-w-[120px]">
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wider">
                {user?.role}
              </p>
            </div>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 text-xs animate-in fade-in zoom-in-95">
              <div className="px-4 py-2 border-b border-gray-100">
                <p className="font-bold text-gray-900 truncate">{user?.name}</p>
                <p className="text-[11px] text-gray-400 truncate">{user?.email}</p>
              </div>

              <div className="py-1">
                <Link
                  to={profilePath}
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50 transition"
                >
                  <span>👤</span> My Profile
                </Link>
                <Link
                  to="/"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50 transition"
                >
                  <span>🏠</span> Platform Home
                </Link>
              </div>

              <div className="pt-1 border-t border-gray-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 font-semibold transition"
                >
                  <span>🚪</span> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
