import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { restaurants, dishesByRestaurant } from '../data/mockData'
import { useCart } from '../context/CartContext'

export default function Restaurante() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { items, dispatch, count } = useCart()

  const restaurant = restaurants.find(r => r.id === id)
  const menuData   = dishesByRestaurant[id]

  const [activeCategory, setActiveCategory] = useState(menuData?.categories[0] || '')

  if (!restaurant || !menuData) {
    return (
      <main className="min-h-screen bg-background pt-20 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">🍽️</div>
          <h2 className="font-display font-bold text-2xl text-on-surface mb-2">Restaurante no encontrado</h2>
          <button onClick={() => navigate('/buscar')} className="btn-primary mt-4">Ver todos</button>
        </div>
      </main>
    )
  }

  const visibleDishes = activeCategory
    ? menuData.dishes.filter(d => d.category === activeCategory)
    : menuData.dishes

  function getQty(dishId) {
    return items.find(i => i.id === dishId)?.qty || 0
  }

  function addToCart(dish) {
    dispatch({ type: 'ADD', item: dish, restaurantId: id, restaurantName: restaurant.name })
  }

  function dec(dish) {
    dispatch({ type: 'DEC', id: dish.id })
  }

  return (
    <main className="min-h-screen bg-background">
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative h-72 md:h-96 overflow-hidden">
        <img
          src={restaurant.heroImage}
          alt={restaurant.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-on-surface/70 via-on-surface/10 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 max-w-7xl mx-auto px-6 pb-8">
          <div className="flex items-end justify-between">
            <div>
              <div className="flex gap-2 mb-2">
                <span className="badge bg-surface-container-lowest/90 backdrop-blur-sm text-on-surface">
                  {restaurant.categoryLabel}
                </span>
                <span className="badge bg-surface-container-lowest/90 backdrop-blur-sm text-on-surface">
                  ★ {restaurant.rating}
                </span>
              </div>
              <h1 className="font-display font-extrabold text-4xl text-white">{restaurant.name}</h1>
              <p className="font-body text-white/80 mt-1">{restaurant.deliveryTime} · {restaurant.deliveryFee === 0 ? 'Envío gratis' : `Envío ${restaurant.deliveryFee.toFixed(2)}€`}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 py-8 flex gap-8">
        {/* ── Category sidebar ─────────────────────────────────────────── */}
        <aside className="w-48 shrink-0 hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <p className="text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-3">Secciones</p>
            {menuData.categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-body transition-all duration-150
                  ${activeCategory === cat
                    ? 'bg-surface-container text-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </aside>

        {/* ── Dishes ───────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0">
          {/* Mobile category tabs */}
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2 mb-6 lg:hidden">
            {menuData.categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 px-4 py-2 rounded-full text-sm font-body transition-all
                  ${activeCategory === cat
                    ? 'bg-gradient-to-r from-primary to-primary-container text-white'
                    : 'bg-surface-container text-on-surface-variant'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <h2 className="font-display font-extrabold text-2xl text-on-surface mb-6">
            {activeCategory}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleDishes.map(dish => {
              const qty = getQty(dish.id)
              return (
                <article
                  key={dish.id}
                  className={`flex gap-4 p-4 rounded-2xl transition-all duration-200
                    ${dish.featured
                      ? 'bg-surface-container ring-2 ring-primary-container/40'
                      : 'bg-surface-container-low'
                    }`}
                >
                  {/* Image */}
                  <div className="w-24 h-24 shrink-0 rounded-xl overflow-hidden bg-surface-container-high">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {dish.featured && (
                          <span className="badge bg-primary-container/20 text-primary text-xs mb-1">
                            ⭐ Destacado
                          </span>
                        )}
                        <h3 className="font-display font-bold text-base text-on-surface leading-tight">
                          {dish.name}
                        </h3>
                      </div>
                      <span className="font-display font-extrabold text-lg text-primary shrink-0">
                        {dish.price.toFixed(2)}€
                      </span>
                    </div>
                    <p className="text-sm font-body text-on-surface-variant mt-1 leading-snug line-clamp-2">
                      {dish.description}
                    </p>

                    {/* Tags */}
                    {dish.tags?.length > 0 && (
                      <div className="flex gap-1.5 mt-2">
                        {dish.tags.map(t => (
                          <span key={t} className="chip text-xs">{t}</span>
                        ))}
                      </div>
                    )}

                    {/* Add/remove controls */}
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs font-body text-on-surface-variant">
                        {dish.calories} kcal
                      </span>
                      {qty === 0 ? (
                        <button
                          onClick={() => addToCart(dish)}
                          className="btn-primary text-sm px-4 py-1.5"
                        >
                          Añadir
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 bg-surface-container-highest rounded-full px-2 py-1">
                          <button
                            onClick={() => dec(dish)}
                            className="w-7 h-7 rounded-full bg-surface-container-high hover:bg-primary hover:text-white flex items-center justify-center font-bold text-on-surface transition-all"
                          >
                            −
                          </button>
                          <span className="font-display font-bold text-sm text-on-surface w-5 text-center">
                            {qty}
                          </span>
                          <button
                            onClick={() => addToCart(dish)}
                            className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-primary-container text-white flex items-center justify-center font-bold transition-all hover:opacity-90"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── Floating cart bar ──────────────────────────────────────────── */}
      {count > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 animate-fade-up">
          <button
            onClick={() => navigate('/carrito')}
            className="btn-primary px-8 py-4 shadow-ambient-lg text-base"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
              {count}
            </span>
            Ver carrito · {items.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2)}€
          </button>
        </div>
      )}
    </main>
  )
}
