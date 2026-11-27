import { useAuth } from '../../context/AuthContext'

export default function Suspended() {
  const { logout } = useAuth()
  return (
    <div className="min-h-screen bg-red-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg max-w-md w-full p-8 text-center">
        <div className="text-5xl mb-4">🚫</div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Account Suspended</h1>
        <p className="text-gray-600 text-sm mb-6">
          Your account has been suspended. Please contact MediScript AI support for assistance.
        </p>
        <button
          onClick={logout}
          className="w-full py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}
