import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Unauthorized() {
  const { user } = useAuth()

  const homeMap = {
    PATIENT: '/patient/dashboard',
    PHARMACY: '/pharmacy/dashboard',
    ADMIN: '/admin/dashboard',
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="text-6xl mb-4">🚫</div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
        <p className="text-gray-600 mb-6">
          You don&apos;t have permission to view this page. This area is restricted to a different
          role.
        </p>
        <div className="flex gap-3 justify-center">
          {user ? (
            <Link
              to={homeMap[user.role] || '/'}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Go to your dashboard
            </Link>
          ) : (
            <Link
              to="/auth/login"
              className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Sign in
            </Link>
          )}
          <Link
            to="/"
            className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  )
}
