import { createContext, useContext, useState } from 'react'
import { auth } from '../services/api'
import { clearOrders } from '../data/ordersStore'

const AuthContext = createContext(null)

function extractUserId(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload?.sub ?? null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('ea_user')
      if (!stored) return null
      const userData = JSON.parse(stored)
      // Backfill user_id from JWT if not stored (sessions anteriores al fix)
      if (!userData.user_id && userData.token) {
        const fromJwt = extractUserId(userData.token)
        if (fromJwt) {
          userData.user_id = fromJwt
          localStorage.setItem('ea_user_id', fromJwt)
          localStorage.setItem('ea_user', JSON.stringify(userData))
        }
      }
      return userData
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
      const userData = {
        email,
        token: data.access_token,
        user_id: data.user_id,
        role: data.role,
        restaurant_id: data.restaurant_id ?? null,
      }
      localStorage.setItem('ea_token', data.access_token)
      localStorage.setItem('ea_user_id', data.user_id)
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

  async function register(email, password, fullName, role = 'CLIENT', restaurantId = null) {
    setLoading(true)
    setError(null)
    try {
      const registerData = await auth.register({
        email,
        password,
        full_name: fullName,
        role,
        restaurant_id: restaurantId,
      })
      const tokenData = await auth.login({ email, password })
      const userId = tokenData.user_id || registerData.user_id || extractUserId(tokenData.access_token)
      const userData = {
        email,
        full_name: fullName,
        user_id: userId,
        token: tokenData.access_token,
        role: tokenData.role || role,
        restaurant_id: tokenData.restaurant_id ?? restaurantId ?? null,
      }
      localStorage.setItem('ea_token', tokenData.access_token)
      localStorage.setItem('ea_user_id', userId)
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
    const currentUser = JSON.parse(localStorage.getItem('ea_user') || '{}')
    clearOrders(currentUser?.user_id)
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
