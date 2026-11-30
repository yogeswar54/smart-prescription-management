import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const NAV_ITEMS = {
  PATIENT: [
    { label: 'Overview', path: '/patient/dashboard', icon: '📊' },
    { label: 'My Prescriptions', path: '/patient/prescriptions', icon: '📄' },
    { label: 'Find a Doctor', path: '/patient/doctors', icon: '🩺' },
    { label: 'Medication Schedule', path: '/patient/medication-schedule', icon: '⏰' },
    { label: "Today's Reminders", path: '/patient/medication-reminders', icon: '🔔' },
    { label: 'Medication History', path: '/patient/history', icon: '📜' },
    { label: 'Find a Pharmacy', path: '/patient/pharmacies', icon: '🏪' },
    { label: 'Pharmacy & Orders', path: '/patient/orders', icon: '💊' },
    { label: 'Voice Assistant', path: '/patient/voice-assistant', icon: '🎙️' },
    { label: 'Guardian Settings', path: '/patient/guardian', icon: '🛡️' },
    { label: 'My Profile', path: '/patient/profile', icon: '👤' },
  ],
  PHARMACY: [
    { label: 'Overview', path: '/pharmacy/dashboard', icon: '📊' },
    { label: 'New Requests', path: '/pharmacy/requests', icon: '📥' },
    { label: 'Orders & History', path: '/pharmacy/orders', icon: '📦' },
    { label: 'Medicine Inventory', path: '/pharmacy/availability', icon: '💊' },
    { label: 'Delivery Management', path: '/pharmacy/delivery', icon: '🚚' },
    { label: 'Pharmacy Profile', path: '/pharmacy/profile', icon: '🏥' },
  ],
  DOCTOR: [
    { label: 'Dashboard', path: '/doctor/dashboard', icon: '📊' },
    { label: 'Consultation Requests', path: '/doctor/consultations', icon: '📥' },
    { label: 'My Patients', path: '/doctor/patients', icon: '👥' },
    { label: 'Prescriptions', path: '/doctor/prescriptions', icon: '📝' },
    { label: 'Consultation History', path: '/doctor/history', icon: '📜' },
    { label: 'Availability & Schedule', path: '/doctor/availability', icon: '🗓️' },
    { label: 'Notifications', path: '/doctor/notifications', icon: '🔔' },
    { label: 'Profile', path: '/doctor/profile', icon: '🩺' },
  ],
  ADMIN: [
    { label: 'Overview', path: '/admin/dashboard', icon: '📊' },
    { label: 'User Management', path: '/admin/users', icon: '👥' },
    { label: 'Patient Management', path: '/admin/patients', icon: '🩺' },
    { label: 'Doctor Management', path: '/admin/doctors', icon: '👨‍⚕️' },
    { label: 'Pharmacy Management', path: '/admin/pharmacies', icon: '🏥' },
    { label: 'Order Monitoring', path: '/admin/orders', icon: '📋' },
    { label: 'Reported Issues', path: '/admin/issues', icon: '⚠️' },
    { label: 'System Analytics', path: '/admin/analytics', icon: '📈' },
    { label: 'Admin Profile', path: '/admin/profile', icon: '⚙️' },
  ],
}

export default function Sidebar({ onItemClick }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const role = user?.role || 'PATIENT'
  const items = NAV_ITEMS[role] || NAV_ITEMS.PATIENT

  async function handleLogout() {
    await logout()
    navigate('/auth/login', { replace: true })
  }

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-full select-none">
      {/* Brand Header */}
      <div className="h-16 px-6 border-b border-gray-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-700 to-teal-500 flex items-center justify-center shadow-xs">
          <span className="text-white text-base font-black">MS</span>
        </div>
        <div>
          <h2 className="text-base font-extrabold text-gray-900 leading-tight">
            MediScript <span className="text-teal-600">AI</span>
          </h2>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
            {role} Portal
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-4 px-3 overflow-y-auto space-y-1">
        <p className="px-3 pb-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          Main Menu
        </p>
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onItemClick}
            end={item.path.endsWith('/dashboard')}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/70'
              }`
            }
          >
            <span className="text-base">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>

      {/* User Footer & Logout */}
      <div className="p-3 border-t border-gray-100">
        <div className="p-3 rounded-xl bg-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-gray-900 truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-gray-500 truncate">{user?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
          >
            <span className="text-sm">🚪</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
