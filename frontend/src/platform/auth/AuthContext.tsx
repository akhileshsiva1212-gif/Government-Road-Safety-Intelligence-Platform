import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import {
  clearSession,
  getStoredUser,
  getToken,
  govApi,
  storeSession,
  type OfficerProfile,
} from '../lib/govApi'

interface AuthState {
  user: OfficerProfile | null
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<OfficerProfile | null>(() => (getToken() ? getStoredUser() : null))

  const login = useCallback(async (username: string, password: string) => {
    const res = await govApi.login(username, password)
    storeSession(res.token, res.user)
    setUser(res.user)
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, isAuthenticated: user !== null, login, logout }),
    [user, login, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
