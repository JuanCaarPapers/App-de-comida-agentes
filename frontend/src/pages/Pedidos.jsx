import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { orders } from '../services/api'
import { restaurants } from '../data/mockData'
import { loadOrders, mergeOrders } from '../data/ordersStore'

const restaurantById = Object.fromEntries(restaurants.map(r => [r.id, r]))

function formatDate(ts) {
  if (!ts) return 'Reciente'
  const d = new Date(ts)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatTime(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
}

function statusLabel(status) {
  const map = {
    delivered:  { text: 'Entregado',  color: 'text-secondary',           bg: 'bg-secondary-container/30' },
    cancelled:  { text: 'Cancelado',  color: 'text-error',               bg: 'bg-error-container/20' },
    pending:    { text: 'Pendiente',  color: 'text-primary',             bg: 'bg-primary-container/20' },
    processing: { text: 'En camino', color: 'text-primary',             bg: 'bg-primary-container/20' },
  }
  return map[status] ?? { text: status ?? 'Desconocido', color: 'text-on-surface-variant', bg: 'bg-surface-container' }
}

export default function Pedidos() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [userOrders, setUserOrders] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState(null)

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    if (!user.user_id) return

    // Mostrar los pedidos locales de inmediato mientras llega la API
    const local = loadOrders(user.user_id)
    if (local.length > 0) {
      setUserOrders(local)
      setLoading(false)
    }

    orders.getByUser(user.user_id)
      .then(apiData => setUserOrders(mergeOrders(apiData, loadOrders(user.user_id))))
      .catch(err  => {
        if (local.length === 0) setError(err.message)
      })
      .finally(() => setLoading(false))
  }, [user, navigate])

  const totalGastado = userOrders.reduce((s, o) => s + (o.order_value ?? 0), 0)

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-3xl mx-auto px-6 py-10">

        {/* Header */}
        <div className="mb-8 animate-fade-up">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center text-xl">
              🧾
            </div>
            <div>
              <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-widest">
                Mi cuenta
              </p>
              <h1 className="font-display font-extrabold text-3xl text-on-surface leading-tight">
                Historial de pedidos
              </h1>
            </div>
          </div>
        </div>

        {/* Stats */}
        {!loading && !error && userOrders.length > 0 && (
          <div className="grid grid-cols-2 gap-4 mb-8 animate-fade-up" style={{ animationDelay: '0.05s' }}>
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                Total pedidos
              </p>
              <p className="font-display font-extrabold text-3xl text-on-surface">{userOrders.length}</p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                Total gastado
              </p>
              <p className="font-display font-extrabold text-3xl text-gradient-warm">
                {totalGastado.toFixed(2)}€
              </p>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center gap-3 py-16 justify-center text-on-surface-variant animate-fade-up">
            <span className="w-5 h-5 rounded-full border-2 border-on-surface-variant/30 border-t-on-surface-variant animate-spin" />
            <span className="font-body text-sm">Cargando pedidos...</span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-error-container/20 rounded-2xl p-5 flex items-start gap-3 animate-fade-up">
            <span className="text-error text-xl">⚠</span>
            <div>
              <p className="font-display font-semibold text-error text-sm">No se pudieron cargar los pedidos</p>
              <p className="text-xs font-body text-on-surface-variant mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && userOrders.length === 0 && (
          <div className="text-center py-20 animate-fade-up">
            <div className="text-6xl mb-4">📦</div>
            <h2 className="font-display font-extrabold text-2xl text-on-surface mb-2">
              Aún no tienes pedidos
            </h2>
            <p className="font-body text-on-surface-variant mb-6">
              Explora los restaurantes y haz tu primer pedido.
            </p>
            <Link to="/buscar" className="btn-primary">
              Explorar restaurantes
            </Link>
          </div>
        )}

        {/* Orders list */}
        {!loading && !error && userOrders.length > 0 && (
          <div className="space-y-4 animate-fade-up" style={{ animationDelay: '0.1s' }}>
            {userOrders.map(order => {
              const rest    = restaurantById[order.restaurant_id]
              const status  = statusLabel(order.status)
              const shortId = order.order_id.replace(/^o_0*/, '#')

              return (
                <div
                  key={order.order_id}
                  className="bg-surface-container-low rounded-2xl p-5 flex gap-4 transition-all duration-200 hover:bg-surface-container"
                >
                  {/* Restaurant image / placeholder */}
                  <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-surface-container-high">
                    {rest?.image
                      ? <img src={rest.image} alt={rest.name} className="w-full h-full object-cover" loading="lazy" />
                      : <div className="w-full h-full flex items-center justify-center text-2xl">🍽️</div>
                    }
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div>
                        <p className="font-display font-bold text-sm text-on-surface">
                          {rest?.name ?? 'Restaurante desconocido'}
                        </p>
                        <p className="text-xs font-body text-on-surface-variant">
                          Pedido {shortId}
                        </p>
                      </div>
                      <span className={`shrink-0 text-xs font-display font-semibold px-3 py-1 rounded-full ${status.bg} ${status.color}`}>
                        {status.text}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2">
                      <div>
                        <p className="font-display font-bold text-lg text-on-surface">
                          {order.order_value?.toFixed(2)}€
                        </p>
                        <p className="text-xs font-body text-on-surface-variant">
                          {formatDate(order.delivery_timestamp)}
                          {formatTime(order.delivery_timestamp) && ` · ${formatTime(order.delivery_timestamp)}`}
                        </p>
                      </div>

                      <button
                        onClick={() => navigate('/reclamaciones/nueva', { state: { preselectedOrderId: order.order_id } })}
                        className="text-xs font-display font-semibold text-on-surface-variant hover:text-primary border border-surface-container-highest hover:border-primary rounded-xl px-3 py-1.5 transition-all duration-200"
                      >
                        Reclamar →
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
