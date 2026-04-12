import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { incidents } from '../services/api'
import { demoOrderIds, claimCategories } from '../data/mockData'

export default function ReclamacionNueva() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [orderId,      setOrderId]      = useState(demoOrderIds[0].id)
  const [category,     setCategory]     = useState('')
  const [description,  setDescription]  = useState('')
  const [submitting,   setSubmitting]   = useState(false)
  const [error,        setError]        = useState(null)

  const charCount = description.length
  const isValid   = category && description.trim().length >= 20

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
            <select
              value={orderId}
              onChange={e => setOrderId(e.target.value)}
              className="input-field"
            >
              {demoOrderIds.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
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
