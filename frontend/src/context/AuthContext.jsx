import { createContext, useContext, useState } from 'react'
import { auth } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('ea_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)

  function clearError() {
    setError(null)
  }

  async function login(email, password) {
    setLoading(true)
    setError(null)
    try {
      const data     = await auth.login({ email, password })
      const userData = { email, token: data.access_token }
      localStorage.setItem('ea_token', data.access_token)
      localStorage.setItem('ea_user', JSON.stringify(userData))
      setUser(userData)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setLoading(false)
    }
  }

  async function register(email, password, fullName) {
    setLoading(true)
    setError(null)
    try {
      const registerData = await auth.register({ email, password, full_name: fullName })
      const tokenData    = await auth.login({ email, password })
      const userData     = {
        email,
        full_name: fullName,
        user_id:   registerData.user_id,
        token:     tokenData.access_token,
      }
      localStorage.setItem('ea_token', tokenData.access_token)
      localStorage.setItem('ea_user_id', registerData.user_id || 'u_000001')
      localStorage.setItem('ea_user', JSON.stringify(userData))
      setUser(userData)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('ea_token')
    localStorage.removeItem('ea_user')
    localStorage.removeItem('ea_user_id')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, login, register, logout, clearError }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
