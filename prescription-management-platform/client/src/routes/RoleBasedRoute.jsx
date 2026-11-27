import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * RoleBasedRoute — renders children only if the user has one of the allowed roles.
 *
 * Usage:
 *   <Route element={<RoleBasedRoute allowedRoles={['PATIENT']} />}>
 *     <Route path="/patient/dashboard" element={<PatientDashboard />} />
 *   </Route>
 *
 * If the user is authenticated but has the wrong role → Unauthorized page.
 * If the user is not authenticated → ProtectedRoute (ancestor) handles redirect.
 */
export default function RoleBasedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    )
  }

  // Check account status first
  if (user?.accountStatus === 'SUSPENDED') {
    return <Navigate to="/auth/suspended" replace />
  }

  if (user?.role === 'PHARMACY' && user?.accountStatus === 'PENDING_APPROVAL') {
    return <Navigate to="/auth/pending-approval" replace />
  }

  if (!allowedRoles.includes(user?.role)) {
    return <Navigate to="/auth/unauthorized" replace />
  }

  return children
}
