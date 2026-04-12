import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { incidents } from '../services/api'

const RESOLUTION_CONFIG = {
  total_refund: {
    icon: '✅',
    title: 'Reembolso total aprobado',
    subtitle: 'Tu reclamación ha sido aceptada íntegramente.',
    colorClass: 'text-secondary',
    bgClass: 'bg-secondary-container/30',
    badgeClass: 'bg-secondary-container text-secondary',
  },
  partial_refund: {
    icon: '🔶',
    title: 'Reembolso parcial aprobado',
    subtitle: 'Se aprueba un reembolso parcial según la evaluación.',
    colorClass: 'text-primary',
    bgClass: 'bg-primary-container/20',
    badgeClass: 'bg-primary-container/30 text-primary',
  },
  escalate: {
    icon: '🔴',
    title: 'Escalado a revisión humana',
    subtitle: 'Un agente de soporte revisará tu caso personalmente.',
    colorClass: 'text-error',
    bgClass: 'bg-error-container/20',
    badgeClass: 'bg-error-container text-error',
  },
  manual_review: {
    icon: '🟣',
    title: 'En revisión manual',
    subtitle: 'Tu caso requiere revisión adicional por nuestro equipo.',
    colorClass: 'text-tertiary',
    bgClass: 'bg-tertiary-container/30',
    badgeClass: 'bg-tertiary-container text-tertiary',
  },
}

function ScoreBar({ label, value, max = 100 }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div>
      <div className="flex justify-between text-xs font-body mb-1.5">
        <span className="text-on-surface-variant">{label}</span>
        <span className="font-semibold text-on-surface">{value}/{max}</span>
      </div>
      <div className="h-2 rounded-full bg-surface-container-highest overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-primary-container transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function ReclamacionResolucion() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    incidents.result(id)
      .then(setResult)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <main className="min-h-screen bg-background pt-20 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary-container/40 border-t-primary animate-spin" />
          <p className="font-body text-on-surface-variant">Cargando resolución...</p>
        </div>
      </main>
    )
  }

  if (error || !result) {
    return (
      <main className="min-h-screen bg-background pt-20 flex items-center justify-center px-6">
        <div className="text-center max-w-sm">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="font-display font-bold text-2xl text-on-surface mb-2">No se pudo cargar la resolución</h2>
          <p className="font-body text-on-surface-variant mb-6">{error}</p>
          <button onClick={() => navigate(`/reclamaciones/${id}/estado`)} className="btn-secondary">
            Ver estado
          </button>
        </div>
      </main>
    )
  }

  const resType = result.decision_type || result.resolution_type || 'manual_review'
  const config  = RESOLUTION_CONFIG[resType] || RESOLUTION_CONFIG.manual_review

  const refund  = result.refund_amount ?? 0
  const score   = result.final_trust_score ?? 0
  const scores  = {
    claim:       result.claim_confidence_score ?? 0,
    user:        result.user_trust_score ?? 0,
    operational: result.operational_risk_score ?? 0,
    final:       result.final_trust_score ?? 0,
  }

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-2xl mx-auto px-6 py-10">

        {/* Header + verdict */}
        <div className={`rounded-3xl p-8 mb-6 ${config.bgClass} animate-fade-up`}>
          <div className="text-5xl mb-4 animate-fade-in">{config.icon}</div>
          <span className={`badge ${config.badgeClass} mb-3`}>
            {resType.replace(/_/g, ' ').toUpperCase()}
          </span>
          <h1 className={`font-display font-extrabold text-3xl mb-2 ${config.colorClass}`}>
            {config.title}
          </h1>
          <p className="font-body text-on-surface-variant">
            {config.subtitle}
          </p>

          {/* Refund amount */}
          {refund > 0 && (
            <div className="mt-6 pt-6 border-t border-outline-variant/30">
              <p className="text-sm font-body text-on-surface-variant mb-1">Importe a reembolsar</p>
              <p className={`font-display font-extrabold text-5xl ${config.colorClass}`}>
                {refund.toFixed(2)}€
              </p>
              <p className="text-xs font-body text-on-surface-variant mt-2">
                Será acreditado en tu método de pago en 3–5 días hábiles.
              </p>
            </div>
          )}
        </div>

        {/* Score breakdown */}
        <div className="bg-surface-container-low rounded-2xl p-6 mb-4 animate-fade-up" style={{ animationDelay: '0.1s' }}>
          <h2 className="font-display font-bold text-base text-on-surface mb-5">
            Puntuación del análisis
          </h2>
          <div className="space-y-4">
            <ScoreBar label="Confianza de la reclamación" value={scores.claim} />
            <ScoreBar label="Confianza del usuario"       value={scores.user} />
            <ScoreBar label="Riesgo operacional"          value={scores.operational} />
            <div className="pt-2">
              <ScoreBar label="Puntuación final"          value={scores.final} />
            </div>
          </div>
        </div>

        {/* Justification */}
        {result.justification && (
          <div className="bg-surface-container-low rounded-2xl p-6 mb-6 animate-fade-up" style={{ animationDelay: '0.2s' }}>
            <h2 className="font-display font-bold text-base text-on-surface mb-3">
              Justificación del sistema
            </h2>
            <p className="font-body font-light text-on-surface-variant leading-relaxed text-sm">
              {result.justification}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 animate-fade-up" style={{ animationDelay: '0.3s' }}>
          <button
            onClick={() => navigate('/')}
            className="btn-primary flex-1 py-3"
          >
            Volver al inicio
          </button>
          <button
            onClick={() => navigate('/reclamaciones/nueva')}
            className="btn-secondary flex-1 py-3"
          >
            Nueva reclamación
          </button>
        </div>

        {/* Incident ID footer */}
        <p className="text-center text-xs font-body text-on-surface-variant mt-6">
          Incident ID: <span className="font-medium">{id}</span>
        </p>
      </div>
    </main>
  )
}
