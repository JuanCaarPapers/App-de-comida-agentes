import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { usePolling } from '../hooks/usePolling'
import PipelineTracker from '../components/PipelineTracker'

const STATUS_META = {
  CREATED:                    { label: 'Reclamación creada',           color: 'text-on-surface-variant',  bg: 'bg-surface-container' },
  QUEUED:                     { label: 'En cola de procesamiento',     color: 'text-on-surface-variant',  bg: 'bg-surface-container' },
  PROCESSING_AGENT_2:         { label: 'Analizando descripción...',    color: 'text-primary',             bg: 'bg-primary-container/20' },
  PROCESSING_AGENT_1:         { label: 'Verificando historial...',     color: 'text-primary',             bg: 'bg-primary-container/20' },
  PROCESSING_AGENT_3:         { label: 'Evaluando restaurante...',     color: 'text-primary',             bg: 'bg-primary-container/20' },
  PROCESSING_AGENT_4:         { label: 'Calculando resolución final...', color: 'text-primary',           bg: 'bg-primary-container/20' },
  COMPLETED:                  { label: 'Resolución lista',             color: 'text-secondary',           bg: 'bg-secondary-container/30' },
  ESCALATED_HEALTH_PRIORITY:  { label: 'Escalado — Prioridad sanitaria', color: 'text-error',            bg: 'bg-error-container/20' },
  FAILED:                     { label: 'Error en el procesamiento',    color: 'text-error',               bg: 'bg-error-container/20' },
}

const ACTIVE_STATES = new Set([
  'PROCESSING_AGENT_2', 'PROCESSING_AGENT_1',
  'PROCESSING_AGENT_3', 'PROCESSING_AGENT_4',
])

export default function ReclamacionEstado() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { status, done, error: pollError } = usePolling(id)

  // Auto-navigate when completed
  useEffect(() => {
    if (status === 'COMPLETED') {
      const t = setTimeout(() => navigate(`/reclamaciones/${id}/resolucion`), 1200)
      return () => clearTimeout(t)
    }
  }, [status, id, navigate])

  const meta = STATUS_META[status] || STATUS_META.QUEUED
  const isActive = status && ACTIVE_STATES.has(status)
  const isError  = status === 'FAILED' || status === 'ESCALATED_HEALTH_PRIORITY'

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-2xl mx-auto px-6 py-10">

        {/* Header */}
        <div className="mb-8 animate-fade-up">
          <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-widest mb-1">
            Reclamación #{id?.slice(-8)}
          </p>
          <h1 className="font-display font-extrabold text-3xl text-on-surface mb-3">
            Estado del análisis
          </h1>

          {/* Status pill */}
          {status && (
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${meta.bg} transition-all duration-500`}>
              {isActive && (
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              )}
              {status === 'COMPLETED' && <span className="text-secondary">✓</span>}
              {isError && <span className={meta.color}>!</span>}
              <span className={`text-sm font-display font-semibold ${meta.color}`}>
                {meta.label}
              </span>
            </div>
          )}

          {!status && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container">
              <span className="w-2 h-2 rounded-full bg-on-surface-variant animate-pulse" />
              <span className="text-sm font-display font-semibold text-on-surface-variant">Conectando...</span>
            </div>
          )}
        </div>

        {/* Pipeline tracker */}
        <div className="bg-surface-container-low rounded-3xl p-6 mb-6 animate-fade-up" style={{ animationDelay: '0.1s' }}>
          <h2 className="font-display font-bold text-base text-on-surface mb-5">
            Pipeline de agentes IA
          </h2>
          <PipelineTracker status={status || 'QUEUED'} />
        </div>

        {/* Info cards */}
        <div className="grid grid-cols-2 gap-4 animate-fade-up" style={{ animationDelay: '0.2s' }}>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Incident ID</p>
            <p className="font-body text-sm text-on-surface font-medium break-all">{id}</p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Tiempo estimado</p>
            <p className="font-display font-bold text-lg text-on-surface">~30 s</p>
          </div>
        </div>

        {/* Completed → CTA */}
        {status === 'COMPLETED' && (
          <div className="mt-6 bg-secondary-container/30 rounded-2xl p-5 flex items-center gap-4 animate-fade-up">
            <span className="text-3xl">✅</span>
            <div className="flex-1">
              <p className="font-display font-bold text-on-surface">¡Resolución lista!</p>
              <p className="text-sm font-body text-on-surface-variant">Redirigiendo automáticamente...</p>
            </div>
            <button
              onClick={() => navigate(`/reclamaciones/${id}/resolucion`)}
              className="btn-primary text-sm px-4 py-2 shrink-0"
            >
              Ver ahora →
            </button>
          </div>
        )}

        {/* Escalated */}
        {status === 'ESCALATED_HEALTH_PRIORITY' && (
          <div className="mt-6 bg-error-container/20 rounded-2xl p-5 animate-fade-up">
            <div className="flex items-start gap-4">
              <span className="text-3xl">⚕️</span>
              <div>
                <p className="font-display font-bold text-error mb-1">Escalado — Prioridad sanitaria</p>
                <p className="text-sm font-body text-on-surface-variant leading-relaxed">
                  Tu reclamación ha sido marcada como posible riesgo sanitario y se ha escalado
                  a nuestro equipo de atención prioritaria. Te contactaremos en menos de 2 horas.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Failed */}
        {(status === 'FAILED' || pollError) && (
          <div className="mt-6 bg-error-container/20 rounded-2xl p-5 animate-fade-up">
            <div className="flex items-start gap-4">
              <span className="text-3xl">❌</span>
              <div>
                <p className="font-display font-bold text-error mb-1">Error en el procesamiento</p>
                <p className="text-sm font-body text-on-surface-variant mb-4">
                  {pollError || 'Ocurrió un problema al procesar tu reclamación. Por favor inténtalo de nuevo.'}
                </p>
                <button
                  onClick={() => navigate('/reclamaciones/nueva')}
                  className="btn-secondary text-sm"
                >
                  Intentar de nuevo
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
