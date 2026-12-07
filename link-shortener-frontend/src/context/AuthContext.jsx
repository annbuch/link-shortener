import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import * as authApi from '../api/auth'
import * as usersApi from '../api/users'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '../utils/authStorage'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getAccessToken())
  const [loading, setLoading] = useState(() => Boolean(getAccessToken()))

  const applySession = useCallback((session) => {
    if (session?.token) {
      saveTokens({ token: session.token, refreshToken: session.refreshToken })
    }
    setToken(session?.token || getAccessToken())
    if (session?.user) setUser(session.user)
    setLoading(false)
    return session
  }, [])

  useEffect(() => {
    let active = true

    const restore = async () => {
      if (!getAccessToken()) {
        setLoading(false)
        return
      }
      try {
        const profile = await usersApi.getProfile()
        if (active) {
          setUser(profile)
          setToken(getAccessToken())
        }
      } catch {
        if (active) {
          clearTokens()
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restore()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleExpired = () => {
      clearTokens()
      setToken(null)
      setUser(null)
    }
    window.addEventListener('auth:expired', handleExpired)
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])

  const login = useCallback(
    async (payload) => applySession(await authApi.login(payload)),
    [applySession],
  )

  const register = useCallback(
    async (payload) => applySession(await authApi.register(payload)),
    [applySession],
  )

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      await authApi.logout(refreshToken)
    } catch {
      clearTokens()
    }
    clearTokens()
    setToken(null)
    setUser(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    const profile = await usersApi.getProfile()
    setUser(profile)
    setToken(getAccessToken())
    return profile
  }, [])

  const patchUser = useCallback((patch) => {
    setUser((previous) => (previous ? { ...previous, ...patch } : previous))
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      refreshProfile,
      patchUser,
    }),
    [user, token, loading, login, register, logout, refreshProfile, patchUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
