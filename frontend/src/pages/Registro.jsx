import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { restaurants } from '../data/mockData'

export default function Registro() {
  const { register, loading, error, clearError } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName]     = useState('')
  const [email, setEmail]           = useState('')
  const [password, setPassword]     = useState('')
  const [confirm, setConfirm]       = useState('')
  const [role, setRole]             = useState('CLIENT')
  const [restaurantId, setRestaurantId] = useState('')
  const [localError, setLocalError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLocalError('')
    if (password !== confirm) {
      setLocalError('Las contraseñas no coinciden.')
      return
    }
    if (password.length < 8) {
      setLocalError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (role === 'RESTAURANT' && !restaurantId) {
      setLocalError('Debes seleccionar un restaurante.')
      return
    }
    const ok = await register(
      email,
      password,
      fullName,
      role,
      role === 'RESTAURANT' ? restaurantId : null,
    )
    if (ok) navigate(role === 'RESTAURANT' ? '/panel-restaurante' : '/')
  }

  const displayError = localError || error

  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-md animate-fade-up">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-2xl font-display font-extrabold mx-auto mb-4 shadow-ambient">
            E
          </div>
          <h1 className="font-display font-extrabold text-3xl text-on-surface mb-1">
            Crea tu cuenta
          </h1>
          <p className="font-body text-on-surface-variant">
            Únete a la galería culinaria
          </p>
        </div>

        {/* Card */}
        <div className="bg-surface-container-low rounded-3xl p-8 shadow-ambient">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Error */}
            {displayError && (
              <div className="bg-error-container/20 rounded-xl px-4 py-3 flex items-start gap-3">
                <span className="text-error text-lg">⚠</span>
                <p className="text-sm font-body text-error">{displayError}</p>
                <button
                  type="button"
                  onClick={() => { clearError(); setLocalError('') }}
                  className="ml-auto text-error/60 hover:text-error"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Account type */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Tipo de cuenta
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'CLIENT',     label: 'Cliente',          emoji: '🍽️' },
                  { value: 'RESTAURANT', label: 'Restaurante',      emoji: '🏪' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRole(opt.value)}
                    className={`flex items-center gap-2 p-3 rounded-xl text-left transition-all duration-200 ${
                      role === opt.value
                        ? 'bg-surface-container ring-2 ring-primary text-on-surface'
                        : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <span className="text-xl">{opt.emoji}</span>
                    <span className="font-display font-semibold text-sm">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Restaurant selector (only for RESTAURANT role) */}
            {role === 'RESTAURANT' && (
              <div>
                <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                  Selecciona tu restaurante
                </label>
                <select
                  value={restaurantId}
                  onChange={e => setRestaurantId(e.target.value)}
                  className="input-field"
                  required
                >
                  <option value="">— Elige un restaurante —</option>
                  {restaurants.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Full name */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Nombre completo
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="María García"
                className="input-field"
                autoComplete="name"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="tu@email.com"
                className="input-field"
                autoComplete="email"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="input-field"
                autoComplete="new-password"
              />
            </div>

            {/* Confirm */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Confirmar contraseña
              </label>
              <input
                type="password"
                required
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="Repite la contraseña"
                className="input-field"
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3.5 text-base mt-2"
            >
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </form>

          <p className="text-center text-sm font-body text-on-surface-variant mt-6">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="text-primary font-semibold hover:underline">
              Iniciar sesión
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
