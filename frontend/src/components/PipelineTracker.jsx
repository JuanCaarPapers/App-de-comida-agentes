/**
 * PipelineTracker — visualises the 4-agent pipeline in real time.
 * Receives the current `status` string from the polling hook.
 */
const STEPS = [
  {
    key: 'PROCESSING_AGENT_2',
    agent: 'Agente 2',
    label: 'Analizando descripción',
    sublabel: 'Detección de riesgo sanitario',
    icon: '🔍',
  },
  {
    key: 'PROCESSING_AGENT_1',
    agent: 'Agente 1',
    label: 'Historial de usuario',
    sublabel: 'Puntuación de confianza',
    icon: '👤',
  },
  {
    key: 'PROCESSING_AGENT_3',
    agent: 'Agente 3',
    label: 'Riesgo operacional',
    sublabel: 'Evaluación del restaurante',
    icon: '🏪',
  },
  {
    key: 'PROCESSING_AGENT_4',
    agent: 'Agente 4',
    label: 'Cálculo final',
    sublabel: 'Decisión de resolución',
    icon: '⚖️',
  },
]

const ORDER = [
  'CREATED',
  'QUEUED',
  'PROCESSING_AGENT_2',
  'PROCESSING_AGENT_1',
  'PROCESSING_AGENT_3',
  'PROCESSING_AGENT_4',
  'COMPLETED',
]

function getStepState(stepKey, currentStatus) {
  const stepIdx = ORDER.indexOf(stepKey)
  const currentIdx = ORDER.indexOf(currentStatus)

  if (currentStatus === 'COMPLETED') return 'done'
  if (currentStatus === 'ESCALATED_HEALTH_PRIORITY') {
    // Health escalation fires at Agent 2
    return stepKey === 'PROCESSING_AGENT_2' ? 'escalated' : 'waiting'
  }
  if (currentStatus === 'FAILED') return 'failed'
  if (currentIdx < 0) return 'waiting'
  if (stepIdx < currentIdx) return 'done'
  if (stepIdx === currentIdx) return 'active'
  return 'waiting'
}

export default function PipelineTracker({ status }) {
  return (
    <div className="space-y-3">
      {STEPS.map((step, i) => {
        const state = getStepState(step.key, status)

        return (
          <div key={step.key} className="flex items-center gap-4">
            {/* Step number / icon */}
            <div
              className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-xl
                transition-all duration-500
                ${state === 'active'   ? 'bg-primary-container animate-pulse-ring shadow-ambient' : ''}
                ${state === 'done'     ? 'bg-secondary-container' : ''}
                ${state === 'escalated'? 'bg-error-container' : ''}
                ${state === 'failed'   ? 'bg-error-container' : ''}
                ${state === 'waiting'  ? 'bg-surface-container-high' : ''}
              `}
            >
              {state === 'done'    ? '✓'   : ''}
              {state === 'active'  ? step.icon : ''}
              {state === 'waiting' ? <span className="text-on-surface-variant text-sm font-display font-bold">{i + 1}</span> : ''}
              {(state === 'escalated' || state === 'failed') ? '!' : ''}
            </div>

            {/* Labels */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`font-display font-semibold text-sm
                    ${state === 'active'   ? 'text-primary' : ''}
                    ${state === 'done'     ? 'text-secondary' : ''}
                    ${state === 'waiting'  ? 'text-on-surface-variant' : ''}
                    ${(state === 'escalated' || state === 'failed') ? 'text-error' : ''}
                  `}
                >
                  {step.label}
                </span>
                {state === 'active' && (
                  <span className="text-xs font-body text-on-surface-variant animate-pulse">
                    procesando...
                  </span>
                )}
              </div>
              <p className="text-xs font-body text-on-surface-variant">
                {step.sublabel} · {step.agent}
              </p>
            </div>

            {/* Status indicator */}
            <div className="shrink-0">
              {state === 'done'    && <span className="badge bg-secondary-container text-secondary">Completado</span>}
              {state === 'active'  && <span className="badge bg-primary-container/30 text-primary">En curso</span>}
              {state === 'waiting' && <span className="badge bg-surface-container text-on-surface-variant">Pendiente</span>}
              {state === 'escalated' && <span className="badge bg-error-container text-error">Escalado</span>}
              {state === 'failed'  && <span className="badge bg-error-container text-error">Error</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
