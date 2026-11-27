import { useAuth } from '../../context/AuthContext'

export default function PendingApproval() {
  const { logout } = useAuth()
  return (
    <div className="min-h-screen bg-amber-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg max-w-md w-full p-8 text-center">
        <div className="text-5xl mb-4">⏳</div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Account Pending Approval</h1>
        <p className="text-gray-600 text-sm mb-6">
          Your pharmacy account is currently under review. An administrator will approve it shortly.
          You will be able to access the pharmacy portal once approved.
        </p>
        <button
          onClick={logout}
          className="w-full py-2.5 bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}
