import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext.js'
import { ApiError } from '../../../shared/lib/apiClient.js'
import {
  getCurrentUser,
  loginResident,
  logoutResident,
  registerResident,
} from '../services/authService.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    getCurrentUser()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 401)) {
          console.error('Unable to restore the current session:', error)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const register = useCallback(async (details) => {
    const result = await registerResident(details)
    setUser(result.user)
    return result.user
  }, [])

  const login = useCallback(async (credentials) => {
    const result = await loginResident(credentials)
    setUser(result.user)
    return result.user
  }, [])

  const logout = useCallback(async () => {
    await logoutResident()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isLoading, register, login, logout }),
    [user, isLoading, register, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
