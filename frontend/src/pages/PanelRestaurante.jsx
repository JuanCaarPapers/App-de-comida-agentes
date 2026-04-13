import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { restaurant } from '../services/api'
import { restaurants } from '../data/mockData'

const restaurantById = Object.fromEntries(restaurants.map(r => [r.id, r]))

const STATUS_LABELS = {
  CREATED:                    { label: 'Creada',           color: 'bg-surface-container-highest text-on-surface-variant' },
  QUEUED:                     { label: 'En cola',          color: 'bg-surface-container-highest text-on-surface-variant' },
  PROCESSING_AGENT_1:         { label: 'Analizando',       color: 'bg-secondary-container/40 text-secondary' },
  PROCESSING_AGENT_2:         { label: 'Analizando',       color: 'bg-secondary-container/40 text-secondary' },
  PROCESSING_AGENT_3:         { label: 'Analizando',       color: 'bg-secondary-container/40 text-secondary' },
  PROCESSING_AGENT_4:         { label: 'Analizando',       color: 'bg-secondary-container/40 text-secondary' },
  ESCALATED_HEALTH_PRIORITY:  { label: 'Prioridad salud',  color: 'bg-error-container/30 text-error' },
  COMPLETED:                  { label: 'Resuelta',         color: 'bg-secondary-container/40 text-secondary' },
  FAILED:                     { label: 'Error',            color: 'bg-error-container/30 text-error' },
}

const DECISION_LABELS = {
  total_refund:   { label: 'Reembolso total',   color: 'text-error' },
  partial_refund: { label: 'Reembolso parcial', color: 'text-secondary' },
  escalate:       { label: 'Escalado',          color: 'text-on-surface-variant' },
  manual_review:  { label: 'Revisión manual',   color: 'text-on-surface-variant' },
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function IncidentBadge({ incident }) {
  const statusInfo = STATUS_LABELS[incident.status] || { label: incident.status, color: 'bg-surface-container text-on-surface-variant' }
  const decisionInfo = incident.decision_type ? DECISION_LABELS[incident.decision_type] : null

  return (
    <div className="bg-surface-container rounded-xl p-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-display font-semibold text-on-surface capitalize">
          {incident.incident_type.replace(/_/g, ' ')}
        </span>
        <span className={`text-xs font-body px-2 py-0.5 rounded-full ${statusInfo.color}`}>
          {statusInfo.label}
        </span>
      </div>
      {decisionInfo && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-xs font-display font-semibold ${decisionInfo.color}`}>
            {decisionInfo.label}
          </span>
          {incident.refund_amount != null && incident.refund_amount > 0 && (
            <span className="text-xs font-body text-on-surface-variant">
              — {incident.refund_amount.toFixed(2)}€
            </span>
          )}
        </div>
      )}
      {incident.justification && (
        <p className="text-xs font-body text-on-surface-variant leading-relaxed line-clamp-2">
          {incident.justification}
        </p>
      )}
      <p className="text-xs font-body text-on-surface-variant/60">{formatDate(incident.created_at)}</p>
    </div>
  )
}

export default function PanelRestaurante() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [orders, setOrders]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [expanded, setExpanded] = useState(null)

  const restaurantInfo = user?.restaurant_id ? restaurantById[user.restaurant_id] : null

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    if (user.role !== 'RESTAURANT') { navigate('/'); return }

    restaurant.getOrders()
      .then(data => setOrders(data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [user])

  const totalOrders    = orders.length
  const totalRevenue   = orders.reduce((s, o) => s + o.order_value, 0)
  const totalIncidents = orders.reduce((s, o) => s + o.incidents.length, 0)
  const resolvedCount  = orders.reduce(
    (s, o) => s + o.incidents.filter(i => i.status === 'COMPLETED').length,
    0
  )

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-5xl mx-auto px-6 py-10">

        {/* Header */}
        <div className="mb-10 animate-fade-up">
          <div className="flex items-center gap-4 mb-4">
            {restaurantInfo?.image && (
              <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0">
                <img src={restaurantInfo.image} alt={restaurantInfo.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div>
              <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-widest">
                Panel de restaurante
              </p>
              <h1 className="font-display font-extrabold text-3xl text-on-surface leading-tight">
                {restaurantInfo?.name || 'Mi restaurante'}
              </h1>
            </div>
          </div>
          <p className="font-body text-on-surface-variant">
            Consulta los pedidos realizados en tu restaurante y el estado de las reclamaciones asociadas.
          </p>
        </div>

        {/* Stats */}
        {!loading && !error && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 animate-fade-up">
            {[
              { label: 'Pedidos',       value: totalOrders,              sub: 'registrados' },
              { label: 'Ingresos',      value: `${totalRevenue.toFixed(2)}€`, sub: 'totales' },
              { label: 'Reclamaciones', value: totalIncidents,           sub: 'recibidas' },
              { label: 'Resueltas',     value: resolvedCount,            sub: 'por IA' },
            ].map(stat => (
              <div key={stat.label} className="bg-surface-container rounded-2xl p-4 text-center">
                <p className="font-display font-extrabold text-2xl text-on-surface">{stat.value}</p>
                <p className="font-display font-semibold text-xs text-primary mt-0.5">{stat.label}</p>
                <p className="font-body text-xs text-on-surface-variant">{stat.sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <span className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <p className="font-body text-on-surface-variant text-sm">Cargando pedidos...</p>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-error-container/20 rounded-xl px-4 py-3 flex items-start gap-3">
            <span className="text-error text-lg">⚠</span>
            <p className="text-sm font-body text-error">{error}</p>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && orders.length === 0 && (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🏪</div>
            <h2 className="font-display font-bold text-xl text-on-surface mb-2">Sin pedidos todavía</h2>
            <p className="font-body text-on-surface-variant">Cuando los clientes realicen pedidos en tu restaurante aparecerán aquí.</p>
          </div>
        )}

        {/* Orders list */}
        {!loading && !error && orders.length > 0 && (
          <div className="space-y-4 animate-fade-up">
            {orders.map(order => {
              const isOpen = expanded === order.order_id
              const hasIncidents = order.incidents.length > 0
              const num = order.order_id.replace(/^o_0*/, '#')

              return (
                <div key={order.order_id} className="bg-surface-container-low rounded-2xl overflow-hidden">
                  {/* Row */}
                  <button
                    className="w-full flex items-center gap-4 p-5 text-left hover:bg-surface-container transition-colors"
                    onClick={() => setExpanded(isOpen ? null : order.order_id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-display font-bold text-on-surface">Pedido {num}</span>
                        {hasIncidents && (
                          <span className="text-xs font-body px-2 py-0.5 rounded-full bg-error-container/30 text-error">
                            {order.incidents.length} reclamación{order.incidents.length > 1 ? 'es' : ''}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-1 flex-wrap">
                        <span className="text-sm font-body text-on-surface-variant">
                          Cliente: <span className="font-mono text-xs">{order.user_id}</span>
                        </span>
                        <span className="text-sm font-body text-on-surface-variant">
                          {formatDate(order.delivery_timestamp)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display font-bold text-lg text-on-surface">{order.order_value.toFixed(2)}€</p>
                      <span className={`text-xs ${isOpen ? 'text-primary' : 'text-on-surface-variant'}`}>
                        {isOpen ? '▲ Ocultar' : '▼ Ver detalle'}
                      </span>
                    </div>
                  </button>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div className="px-5 pb-5 border-t border-surface-container-highest/50">
                      {hasIncidents ? (
                        <div className="mt-4 space-y-3">
                          <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider">
                            Reclamaciones
                          </p>
                          {order.incidents.map(incident => (
                            <IncidentBadge key={incident.incident_id} incident={incident} />
                          ))}
                        </div>
                      ) : (
                        <p className="mt-4 text-sm font-body text-on-surface-variant">
                          Sin reclamaciones registradas para este pedido.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
