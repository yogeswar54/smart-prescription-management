import { createContext, useContext, useState } from 'react'

const AppContext = createContext(null)

/**
 * AppProvider wraps the entire app and makes shared state available
 * to any component via the useAppContext hook.
 *
 * Phase 1: only tracks the user's role.
 * Future phases will add: authenticated user object, prescription data, etc.
 */
export function AppProvider({ children }) {
  // null means no role selected yet. Options: 'patient' | 'pharmacy' | 'admin'
  const [userRole, setUserRole] = useState(null)

  const value = {
    userRole,
    setUserRole,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

/**
 * Custom hook to consume AppContext.
 * Throws a helpful error if used outside of AppProvider.
 */
export function useAppContext() {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useAppContext must be used inside <AppProvider>. Check your component tree.')
  }
  return context
}
