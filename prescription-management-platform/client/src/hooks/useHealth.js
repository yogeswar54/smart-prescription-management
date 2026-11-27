import { useState, useEffect } from 'react'
import { checkBackendHealth } from '../services/healthService.js'

/**
 * Custom hook that checks whether the backend is reachable on mount.
 *
 * Returns:
 *   status  — the health response object from the server (or null)
 *   loading — true while the request is in flight
 *   error   — error message string if the request failed, otherwise null
 *
 * Usage:
 *   const { status, loading, error } = useHealth()
 */
export function useHealth() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    checkBackendHealth()
      .then((data) => {
        setStatus(data)
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message || 'Backend unreachable')
        setLoading(false)
      })
  }, [])

  return { status, loading, error }
}
