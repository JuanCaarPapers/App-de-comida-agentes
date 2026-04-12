import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { orders } from '../services/api'
import { saveOrder } from '../data/ordersStore'

const DELIVERY_FEE = 1.50
const SERVICE_FEE  = 0.75

export default function Carrito() {
  const { items, total, restaurantName, restaurantId, dispatch } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)

  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-background pt-20 flex items-center justify-center">
        <div className="text-center animate-fade-up">
          <div className="text-6xl mb-4">🛒</div>
          <h2 className="font-display font-extrabold text-3xl text-on-surface mb-3">Tu carrito está vacío</h2>
          <p className="font-body text-on-surface-variant mb-6">Explora nuestros restaurantes y añade algo delicioso.</p>
          <button onClick={() => navigate('/buscar')} className="btn-primary">
            Explorar restaurantes
          </button>
        </div>
      </main>
    )
  }

  const grandTotal = total + DELIVERY_FEE + SERVICE_FEE

  async function handleConfirm() {
    const userId = user?.user_id || localStorage.getItem('ea_user_id')
    if (!userId) {
      setError('Debes iniciar sesión para confirmar el pedido.')
      return
    }
    setConfirming(true)
    setError(null)
    try {
      const newOrder = await orders.create({
        restaurant_id: restaurantId,
        order_value: total + DELIVERY_FEE + SERVICE_FEE,
      })
      saveOrder(userId, {
        ...newOrder,
        restaurant_id: restaurantId,
        order_value: total + DELIVERY_FEE + SERVICE_FEE,
      })
      dispatch({ type: 'CLEAR' })
      navigate('/pedidos')
    } catch (err) {
      setError('No se pudo registrar el pedido. Inicia sesión e inténtalo de nuevo.')
      setConfirming(false)
    }
  }

  return (
    <main className="min-h-screen bg-background pt-20">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display font-extrabold text-4xl text-on-surface mb-1">Tu pedido</h1>
          {restaurantName && (
            <p className="font-body text-on-surface-variant">{restaurantName}</p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ── Items list ────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-4">
            {items.map(item => (
              <div
                key={item.id}
                className="flex gap-4 p-4 bg-surface-container rounded-2xl"
              >
                <div className="w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-surface-container-high">
                  <img src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-on-surface">{item.name}</h3>
                    <span className="font-display font-bold text-base text-on-surface shrink-0">
                      {(item.price * item.qty).toFixed(2)}€
                    </span>
                  </div>
                  <p className="text-sm font-body text-on-surface-variant mt-0.5">
                    {item.price.toFixed(2)}€ c/u
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    {/* Qty controls */}
                    <div className="flex items-center gap-2 bg-surface-container-highest rounded-full px-2 py-1">
                      <button
                        onClick={() => dispatch({ type: 'DEC', id: item.id })}
                        className="w-7 h-7 rounded-full bg-surface-container-high hover:bg-primary hover:text-white flex items-center justify-center font-bold text-on-surface transition-all"
                      >
                        −
                      </button>
                      <span className="font-display font-bold text-sm text-on-surface w-5 text-center">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => dispatch({ type: 'ADD', item, restaurantId: null, restaurantName: null })}
                        className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-primary-container text-white flex items-center justify-center font-bold"
                      >
                        +
                      </button>
                    </div>
                    <button
                      onClick={() => dispatch({ type: 'REMOVE', id: item.id })}
                      className="text-xs font-body text-on-surface-variant hover:text-error transition-colors"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {/* Delivery note */}
            <div className="p-4 bg-surface-container-low rounded-2xl">
              <label className="block text-sm font-display font-semibold text-on-surface mb-2">
                Notas para el restaurante (opcional)
              </label>
              <textarea
                rows={2}
                placeholder="Sin cebolla, alergia al gluten..."
                className="input-field resize-none"
              />
            </div>
          </div>

          {/* ── Order summary ─────────────────────────────────────────── */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-surface-container rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-bold text-xl text-on-surface">Resumen</h2>

              {/* Lines */}
              <div className="space-y-3 text-sm font-body">
                <div className="flex justify-between text-on-surface-variant">
                  <span>Subtotal</span>
                  <span>{total.toFixed(2)}€</span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>Envío</span>
                  <span>{DELIVERY_FEE.toFixed(2)}€</span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>Servicio</span>
                  <span>{SERVICE_FEE.toFixed(2)}€</span>
                </div>
              </div>

              {/* Total */}
              <div className="pt-3 flex justify-between items-baseline">
                <span className="font-display font-bold text-lg text-on-surface">Total</span>
                <span className="font-display font-extrabold text-4xl text-gradient-warm">
                  {grandTotal.toFixed(2)}€
                </span>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                  Dirección de entrega
                </label>
                <input
                  type="text"
                  defaultValue="Calle Gran Vía 42, 28013 Madrid"
                  className="input-field text-sm"
                />
              </div>

              {/* Confirm */}
              {error && (
                <p className="text-xs font-body text-error bg-error-container/20 rounded-xl px-3 py-2">{error}</p>
              )}
              <button
                onClick={handleConfirm}
                disabled={confirming}
                className="btn-primary w-full py-4 text-base"
              >
                {confirming ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Procesando...
                  </span>
                ) : (
                  'Confirmar pedido'
                )}
              </button>
              <p className="text-xs font-body text-on-surface-variant text-center leading-relaxed">
                Tu pedido quedará registrado en tu historial.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
