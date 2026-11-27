import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { authService } from '../services/authService'
import { setAccessTokenGetter, setTokenRefreshHandler } from '../services/api'

/**
 * AuthContext — single source of truth for authentication state.
 *
 * Key design decisions:
 * 1. accessToken lives in React state (memory), never localStorage.
 *    If the page refreshes, the token is gone — that's intentional.
 *    The refresh cookie (HTTP-only) silently restores the session on load.
 *
 * 2. On mount, we always call /auth/refresh. If the refresh cookie is valid,
 *    we get back a fresh access token and the user is "re-logged in" silently.
 *    If not, they see the login page.
 *
 * 3. We pass a getter function to the api.js interceptor so the latest
 *    token is always used without circular imports.
 */

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [accessToken, setAccessToken] = useState(null)
  const [loading, setLoading] = useState(true) // true while restoring session on mount

  // Keep a ref so the interceptor's closure always reads the current token
  const tokenRef = useRef(null)

  // Wire up the token getter for the Axios interceptor
  useEffect(() => {
    setAccessTokenGetter(() => tokenRef.current)
  }, [])

  // Wire up the refresh handler so the interceptor can update state after a silent refresh
  useEffect(() => {
    setTokenRefreshHandler((newToken, newUser) => {
      tokenRef.current = newToken
      setAccessToken(newToken)
      setUser(newUser)
    })
  }, [])

  // Keep the ref in sync with state
  useEffect(() => {
    tokenRef.current = accessToken
  }, [accessToken])

  /**
   * Restore session on page load / refresh.
   * Calls /auth/refresh using the HTTP-only cookie (browser sends it automatically).
   * On success: sets user + token. On failure: user stays null → login page.
   */
  useEffect(() => {
    async function restoreSession() {
      try {
        const res = await authService.refresh()
        setUser(res.data.data.user)
        setAccessToken(res.data.data.accessToken)
      } catch {
        // No valid refresh cookie — user needs to log in
        setUser(null)
        setAccessToken(null)
      } finally {
        setLoading(false)
      }
    }
    restoreSession()
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await authService.login(email, password)
    const { user: loggedInUser, accessToken: token } = res.data.data
    setUser(loggedInUser)
    setAccessToken(token)
    return loggedInUser // return so the caller can redirect based on role
  }, [])

  const demoLogin = useCallback((role = 'PATIENT') => {
    const mockUsers = {
      PATIENT: {
        id: 'demo-patient-1',
        name: 'Sunita Sharma (Demo Patient)',
        email: 'patient@mediscript.ai',
        role: 'PATIENT',
        preferredLanguage: 'hi',
        accountStatus: 'ACTIVE',
      },
      PHARMACY: {
        id: 'demo-pharmacy-1',
        name: 'Apollo Chemist (Demo Pharmacy)',
        email: 'pharmacy@mediscript.ai',
        role: 'PHARMACY',
        preferredLanguage: 'en',
        accountStatus: 'ACTIVE',
      },
      ADMIN: {
        id: 'demo-admin-1',
        name: 'System Admin (Demo)',
        email: 'admin@mediscript.ai',
        role: 'ADMIN',
        preferredLanguage: 'en',
        accountStatus: 'ACTIVE',
      },
    }

    const demoUser = mockUsers[role] || mockUsers.PATIENT
    const demoToken = 'demo-jwt-token-' + role.toLowerCase()
    setUser(demoUser)
    setAccessToken(demoToken)
    return demoUser
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Even if the server call fails, clear client state
    }
    setUser(null)
    setAccessToken(null)
  }, [])

  const value = {
    user,
    accessToken,
    loading,
    login,
    demoLogin,
    logout,
    isAuthenticated: !!user,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * useAuth hook — consume AuthContext from any component.
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>. Check your component tree.')
  }
  return context
}
