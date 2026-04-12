import { Link } from 'react-router-dom'

export default function RestaurantCard({ restaurant }) {
  const { id, name, categoryLabel, rating, deliveryTime, deliveryFee, image, tags } = restaurant

  return (
    <Link to={`/restaurante/${id}`} className="group block">
      <article className="card-elevated overflow-hidden hover:shadow-ambient-lg transition-all duration-300 hover:-translate-y-0.5">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-container-high">
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-on-surface/30 to-transparent" />
          {/* Rating badge */}
          <div className="absolute top-3 right-3 flex items-center gap-1 bg-surface-container-lowest/90 backdrop-blur-sm px-2.5 py-1 rounded-full">
            <StarIcon />
            <span className="text-xs font-display font-bold text-on-surface">{rating}</span>
          </div>
        </div>

        {/* Info */}
        <div className="p-4 bg-surface-container">
          <h3 className="font-display font-bold text-lg text-on-surface leading-tight mb-1">
            {name}
          </h3>
          <p className="text-sm font-body text-on-surface-variant mb-3">
            {categoryLabel} · {deliveryTime}
          </p>

          {/* Tags */}
          {tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {tags.slice(0, 2).map(tag => (
                <span key={tag} className="chip text-xs">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between text-xs font-body text-on-surface-variant pt-2 border-t-0">
            <span className="bg-surface-container-high px-2.5 py-1 rounded-full">
              {deliveryFee === 0 ? 'Envío gratis' : `Envío ${deliveryFee.toFixed(2)}€`}
            </span>
            <span className="text-primary font-semibold">Ver menú →</span>
          </div>
        </div>
      </article>
    </Link>
  )
}

function StarIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="#a83100" className="shrink-0">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  )
}
