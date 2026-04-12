import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { restaurants, categories, featuredDishes } from '../data/mockData'
import RestaurantCard from '../components/RestaurantCard'
import DishSpotlight from '../components/DishSpotlight'

export default function Home() {
  const [activeCategory, setActiveCategory] = useState('all')
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const filtered = activeCategory === 'all'
    ? restaurants
    : restaurants.filter(r => r.category === activeCategory)

  function handleSearch(e) {
    e.preventDefault()
    navigate(`/buscar?q=${encodeURIComponent(query)}`)
  }

  return (
    <main className="min-h-screen bg-background">
      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative min-h-[88vh] flex items-end overflow-hidden">
        {/* Background image */}
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1600&q=85"
            alt="Editorial Appetition hero"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-on-surface/75 via-on-surface/20 to-transparent" />
        </div>

        {/* Hero content */}
        <div className="relative z-10 max-w-7xl mx-auto px-6 pb-20 pt-32 w-full">
          <div className="max-w-2xl animate-fade-up">
            <span className="chip mb-4 inline-flex">
              🍽️ La galería culinaria de tu ciudad
            </span>
            <h1 className="font-display font-extrabold text-5xl md:text-6xl text-white leading-[1.05] mb-6">
              Comida de autor,<br />
              <span style={{ color: '#ff784d' }}>entregada</span> en tu puerta.
            </h1>
            <p className="font-body text-lg text-white/80 mb-8 leading-relaxed max-w-xl">
              Restaurantes premium seleccionados. Ingredientes de primera. Reclamaciones resueltas con IA en minutos.
            </p>

            {/* Search bar */}
            <form onSubmit={handleSearch} className="flex gap-3 max-w-lg">
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Busca restaurantes, platos, cocinas..."
                className="flex-1 bg-white/90 backdrop-blur-sm rounded-full px-5 py-3.5
                           font-body text-on-surface placeholder:text-on-surface-variant
                           outline-none focus:ring-2 focus:ring-white/60 transition-all"
              />
              <button type="submit" className="btn-primary px-6 py-3.5 shrink-0">
                Buscar
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* ── Imperdibles (Dish Spotlight) ──────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-sm font-body font-medium text-primary mb-1 uppercase tracking-widest">Selección editorial</p>
            <h2 className="section-title">Imperdibles de hoy</h2>
          </div>
          <button
            onClick={() => navigate('/buscar')}
            className="btn-tertiary hidden sm:flex"
          >
            Ver todos →
          </button>
        </div>

        {/* Dish Spotlight grid — pt-10 to give room for overflowing image */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-10">
          {featuredDishes.map(dish => (
            <DishSpotlight key={dish.id} dish={dish} />
          ))}
        </div>
      </section>

      {/* ── Category chips ───────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-full
                font-body font-medium text-sm transition-all duration-200
                ${activeCategory === cat.id
                  ? 'bg-gradient-to-r from-primary to-primary-container text-white shadow-ambient'
                  : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                }`}
            >
              <span>{cat.emoji}</span>
              {cat.label}
            </button>
          ))}
        </div>
      </section>

      {/* ── Restaurants grid ─────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="flex items-end justify-between mb-8">
          <h2 className="section-title">
            {activeCategory === 'all'
              ? 'Todos los restaurantes'
              : categories.find(c => c.id === activeCategory)?.label}
          </h2>
          <span className="text-sm font-body text-on-surface-variant">
            {filtered.length} resultados
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(r => (
            <RestaurantCard key={r.id} restaurant={r} />
          ))}
        </div>
      </section>

      {/* ── Editorial banner: Reclamaciones ──────────────────────────── */}
      <section className="bg-surface-container-high py-16">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1">
            <span className="chip mb-3 inline-flex">⚡ Resolución automática</span>
            <h2 className="font-display font-extrabold text-3xl text-on-surface mb-4 leading-tight">
              ¿Algo salió mal con tu pedido?<br />
              <span className="text-gradient-warm">Lo resolvemos en minutos.</span>
            </h2>
            <p className="font-body text-on-surface-variant leading-relaxed mb-6 max-w-md">
              Nuestro sistema de IA analiza tu reclamación automáticamente: historial, riesgo y contexto — sin esperas ni llamadas.
            </p>
            <button
              onClick={() => navigate('/reclamaciones/nueva')}
              className="btn-primary"
            >
              Iniciar reclamación →
            </button>
          </div>
          <div className="flex-1 flex justify-end">
            <div className="grid grid-cols-2 gap-3 max-w-xs w-full">
              {[
                { icon: '🤖', title: '4 agentes IA', sub: 'Análisis completo' },
                { icon: '⚡', title: 'Resolución rápida', sub: 'En minutos' },
                { icon: '🔒', title: 'Seguro', sub: 'JWT protegido' },
                { icon: '📊', title: 'Transparente', sub: 'Puntuación visible' },
              ].map(item => (
                <div key={item.title} className="bg-surface-container-lowest rounded-2xl p-4">
                  <div className="text-2xl mb-2">{item.icon}</div>
                  <p className="font-display font-bold text-sm text-on-surface">{item.title}</p>
                  <p className="text-xs font-body text-on-surface-variant">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
