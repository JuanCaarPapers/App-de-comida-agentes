import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { restaurants, categories } from '../data/mockData'
import RestaurantCard from '../components/RestaurantCard'

const SORT_OPTIONS = [
  { value: 'rating',   label: 'Mejor valorados' },
  { value: 'delivery', label: 'Entrega más rápida' },
  { value: 'fee',      label: 'Menor coste de envío' },
]

export default function Buscar() {
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') || ''

  const [query, setQuery]             = useState(initialQuery)
  const [activeCategory, setCategory] = useState('all')
  const [sort, setSort]               = useState('rating')
  const [maxFee, setMaxFee]           = useState(5)
  const [minRating, setMinRating]     = useState(0)

  const results = useMemo(() => {
    let list = [...restaurants]

    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.categoryLabel.toLowerCase().includes(q) ||
        r.tags?.some(t => t.toLowerCase().includes(q))
      )
    }

    if (activeCategory !== 'all') {
      list = list.filter(r => r.category === activeCategory)
    }

    list = list.filter(r => r.deliveryFee <= maxFee && r.rating >= minRating)

    list.sort((a, b) => {
      if (sort === 'rating')   return b.rating - a.rating
      if (sort === 'delivery') return parseInt(a.deliveryTime) - parseInt(b.deliveryTime)
      if (sort === 'fee')      return a.deliveryFee - b.deliveryFee
      return 0
    })

    return list
  }, [query, activeCategory, sort, maxFee, minRating])

  return (
    <main className="min-h-screen bg-background pt-20">
      {/* Page header */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <h1 className="font-display font-extrabold text-4xl text-on-surface mb-2">
          Explorar restaurantes
        </h1>
        <p className="font-body text-on-surface-variant">
          {results.length} {results.length === 1 ? 'restaurante' : 'restaurantes'} disponibles
        </p>
      </div>

      <div className="max-w-7xl mx-auto px-6 pb-20 flex gap-8">
        {/* ── Sidebar ─────────────────────────────────────────────────── */}
        <aside className="w-64 shrink-0 hidden lg:block">
          <div className="sticky top-24 space-y-6">
            {/* Search input */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Buscar
              </label>
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Restaurante o cocina..."
                className="input-field"
              />
            </div>

            {/* Categories */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-3">
                Cocina
              </label>
              <div className="space-y-1">
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-body transition-all duration-150 text-left
                      ${activeCategory === cat.id
                        ? 'bg-surface-container text-primary font-semibold'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                      }`}
                  >
                    <span>{cat.emoji}</span>
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Min rating */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Valoración mínima: {minRating > 0 ? `${minRating}★` : 'Todas'}
              </label>
              <div className="flex gap-2">
                {[0, 4.0, 4.5, 4.7].map(r => (
                  <button
                    key={r}
                    onClick={() => setMinRating(r)}
                    className={`flex-1 py-2 rounded-xl text-xs font-body transition-all
                      ${minRating === r
                        ? 'bg-surface-container text-primary font-semibold'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                      }`}
                  >
                    {r === 0 ? 'Todas' : `${r}+`}
                  </button>
                ))}
              </div>
            </div>

            {/* Max delivery fee */}
            <div>
              <label className="block text-xs font-display font-semibold text-on-surface-variant uppercase tracking-wider mb-2">
                Coste máx. de envío: {maxFee < 5 ? `${maxFee.toFixed(2)}€` : 'Sin límite'}
              </label>
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={maxFee}
                onChange={e => setMaxFee(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs font-body text-on-surface-variant mt-1">
                <span>Gratis</span>
                <span>5.00€</span>
              </div>
            </div>

            {/* Reset */}
            <button
              onClick={() => { setQuery(''); setCategory('all'); setSort('rating'); setMaxFee(5); setMinRating(0) }}
              className="btn-tertiary w-full text-sm"
            >
              Limpiar filtros
            </button>
          </div>
        </aside>

        {/* ── Results ─────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0">
          {/* Sort + mobile search */}
          <div className="flex items-center gap-3 mb-6">
            {/* Mobile search */}
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar..."
              className="input-field flex-1 lg:hidden"
            />
            {/* Sort select */}
            <select
              value={sort}
              onChange={e => setSort(e.target.value)}
              className="input-field shrink-0 w-auto lg:ml-auto cursor-pointer"
            >
              {SORT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {results.length === 0 ? (
            <div className="text-center py-20">
              <div className="text-5xl mb-4">🍽️</div>
              <h3 className="font-display font-bold text-xl text-on-surface mb-2">
                Sin resultados
              </h3>
              <p className="font-body text-on-surface-variant">
                Prueba con otros filtros o amplía la búsqueda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {results.map(r => (
                <RestaurantCard key={r.id} restaurant={r} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
