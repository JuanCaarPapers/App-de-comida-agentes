import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { incidents, orders } from '../services/api'
import { restaurants, claimCategories } from '../data/mockData'
import { loadOrders, mergeOrders } from '../data/ordersStore'

const restaurantNameById = Object.fromEntries(restaurants.map(r => [r.id, r.name]))

function orderLabel(order) {
  const num = order.order_id.replace(/^o_0*/, '#')
  const rest = restaurantNameById[order.restaurant_id] || order.restaurant_id || 'Restaurante desconocido'
  return `Pedido ${num} — ${rest}`
}

export default function ReclamacionNueva() {
  const { user } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()
  const preselected = location.state?.preselectedOrderId ?? null

  const [userOrders,   setUserOrders]   = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [orderId,      setOrderId]      = useState('')
  const [category,     setCategory]     = useState('')
  const [description,  setDescription]  = useState('')
  const [submitting,   setSubmitting]   = useState(false)
  const [error,        setError]        = useState(null)

  // Resolver user_id desde todas las fuentes disponibles
  const resolvedUserId = user?.user_id
    || localStorage.getItem('ea_user_id')
    || (() => {
      try {
        const stored = JSON.parse(localStorage.getItem('ea_user') || '{}')
        if (stored.token) {
          const p = JSON.parse(atob(stored.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
          return p?.sub ?? null
        }
      } catch { return null }
    })()

  // Cargar pedidos del usuario al montar o cuando cambie el userId
  useEffect(() => {
    if (!resolvedUserId) return

    const local = loadOrders(resolvedUserId)
    if (local.length > 0) {
      setUserOrders(local)
      setOrdersLoading(false)
    } else {
      setOrdersLoading(true)
    }

    orders.getByUser(resolvedUserId)
      .then(apiData => setUserOrders(mergeOrders(apiData, local)))
      .catch(() => {})
      .finally(() => setOrdersLoading(false))
  }, [resolvedUserId])

  // Sincronizar orderId cada vez que cambie la lista de pedidos
  useEffect(() => {
    if (userOrders.length === 0) return
    // Si hay un pedido preseleccionado y existe en la lista, usarlo
    if (preselected && userOrders.some(o => o.order_id === preselected)) {
      setOrderId(preselected)
      return
    }
    // Si el orderId actual ya está en la lista, no cambiar
    if (orderId && userOrders.some(o => o.order_id === orderId)) return
    // Si no, seleccionar el primero
    setOrderId(userOrders[0].order_id)
  }, [userOrders])

  const charCount = description.length
  const isValid   = orderId && category && description.trim().length >= 20

  async function handleSubmit(e) {
    e.preventDefault()
    if (!user) { navigate('/login'); return }
    setSubmitting(true)
    setError(null)
    try {
      const data = await incidents.submit({ order_id: orderId, description, category })
      navigate(`/reclamaciones/${data.incident_id}/estado`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const selectedCat = claimCategories.find(c => c.id === category)

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-2xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-10 animate-fade-up">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center text-xl">
              📋
            </div>
            <div>
              <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-widest">
                Sistema de reclamaciones
              </p>
              <h1 className="font-display font-extrabold text-3xl text-on-surface leading-tight">
                Iniciar reclamación
              </h1>
            </div>
          </div>
          <p className="font-body text-on-surface-variant leading-relaxed">
            Describe el problema con detalle. Nuestro sistema de IA analizará tu reclamación
            y emitirá una resolución automática en minutos.
          </p>
        </div>

        {/* Auth warning */}
        {!user && (
          <div className="bg-surface-container rounded-2xl p-4 mb-6 flex items-center gap-3">
            <span className="text-2xl">🔒</span>
            <div className="flex-1">
              <p className="text-sm font-display font-semibold text-on-surface">Necesitas iniciar sesión</p>
              <p className="text-xs font-body text-on-surface-variant">Tu cuenta es necesaria para gestionar la reclamación.</p>
            </div>
            <button onClick={() => navigate('/login')} className="btn-primary text-sm px-4 py-2">
              Entrar
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6 animate-fade-up" style={{ animationDelay: '0.1s', opacity: 0, animationFillMode: 'forwards' }}>

          {/* Error */}
          {error && (
            <div className="bg-error-container/20 rounded-xl px-4 py-3 flex items-start gap-3">
              <span className="text-error text-lg">⚠</span>
              <p className="text-sm font-body text-error">{error}</p>
            </div>
          )}

          {/* Step 1 — Order */}
          <div className="bg-surface-container-low rounded-2xl p-5">
            <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-3">
              Paso 1 — Selecciona el pedido
            </label>
            {ordersLoading ? (
              <div className="flex items-center gap-2 text-sm font-body text-on-surface-variant py-2">
                <span className="w-4 h-4 rounded-full border-2 border-on-surface-variant/30 border-t-on-surface-variant animate-spin" />
                Cargando tus pedidos...
              </div>
            ) : userOrders.length > 0 ? (
              <select
                value={orderId}
                onChange={e => setOrderId(e.target.value)}
                className="input-field"
              >
                {userOrders.map(o => (
                  <option key={o.order_id} value={o.order_id}>{orderLabel(o)}</option>
                ))}
              </select>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={orderId}
                  onChange={e => setOrderId(e.target.value.trim())}
                  placeholder="Ej: o_000000001"
                  className="input-field"
                />
                <p className="text-xs font-body text-on-surface-variant">
                  No se encontraron pedidos en tu cuenta. Puedes introducir el ID del pedido manualmente.
                </p>
              </div>
            )}
          </div>

          {/* Step 2 — Category */}
          <div className="bg-surface-container-low rounded-2xl p-5">
            <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-3">
              Paso 2 — Motivo de la reclamación
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {claimCategories.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`flex flex-col items-start gap-1 p-3 rounded-xl text-left transition-all duration-200
                    ${category === cat.id
                      ? 'bg-surface-container ring-2 ring-primary text-on-surface shadow-ambient'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container'
                    }
                    ${cat.id === 'problema_sanitario' ? 'col-span-2 sm:col-span-1' : ''}
                  `}
                >
                  <span className="text-xl">{cat.emoji}</span>
                  <span className="font-display font-semibold text-xs leading-tight">{cat.label}</span>
                </button>
              ))}
            </div>
            {selectedCat && (
              <p className="text-xs font-body text-on-surface-variant mt-3 bg-surface-container px-3 py-2 rounded-lg">
                ℹ {selectedCat.description}
                {selectedCat.id === 'problema_sanitario' && (
                  <span className="text-error font-semibold ml-1">— Prioridad máxima</span>
                )}
              </p>
            )}
          </div>

          {/* Step 3 — Description */}
          <div className="bg-surface-container-low rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider">
                Paso 3 — Descripción detallada
              </label>
              <span className={`text-xs font-body ${charCount < 20 ? 'text-on-surface-variant' : 'text-secondary'}`}>
                {charCount}/500 caracteres
              </span>
            </div>
            <textarea
              rows={5}
              required
              minLength={20}
              maxLength={500}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe con detalle qué ocurrió: qué pediste, qué recibiste, cuándo ocurrió, cualquier información relevante..."
              className="input-field resize-none"
            />
            {charCount > 0 && charCount < 20 && (
              <p className="text-xs font-body text-on-surface-variant mt-2">
                Mínimo 20 caracteres ({20 - charCount} restantes)
              </p>
            )}
          </div>

          {/* Progress indicator */}
          <div className="flex items-center gap-2">
            {[!!orderId, !!category, charCount >= 20].map((done, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className={`w-2 h-2 rounded-full transition-all ${done ? 'bg-secondary' : 'bg-surface-container-highest'}`} />
                {i < 2 && <div className="w-6 h-px bg-surface-container-highest" />}
              </div>
            ))}
            <span className="text-xs font-body text-on-surface-variant ml-2">
              {[!!orderId, !!category, charCount >= 20].filter(Boolean).length}/3 pasos completados
            </span>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={!isValid || submitting || !user}
            className="btn-primary w-full py-4 text-base"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Enviando reclamación...
              </span>
            ) : (
              'Enviar reclamación →'
            )}
          </button>
        </form>
      </div>
    </main>
  )
}
