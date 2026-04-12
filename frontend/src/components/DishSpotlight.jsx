import { Link } from 'react-router-dom'

/** Editorial "Dish Spotlight" — image overflows the top-right corner of the card */
export default function DishSpotlight({ dish }) {
  const { name, restaurantName, restaurantId, price, image, tag } = dish

  return (
    <Link to={`/restaurante/${restaurantId}`} className="group block">
      <article className="relative overflow-visible bg-surface-container rounded-2xl p-5 pt-16 hover:shadow-ambient-lg transition-all duration-300 hover:-translate-y-1">
        {/* Overflowing image — the "Dish Spotlight" signature */}
        <div className="absolute -top-6 right-4 w-28 h-28 rounded-xl overflow-hidden shadow-ambient-lg z-10 ring-4 ring-surface-container-low group-hover:ring-surface-container transition-all duration-300">
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          />
        </div>

        {/* Tag */}
        {tag && (
          <span className="badge bg-primary-container/20 text-primary mb-2">
            {tag}
          </span>
        )}

        {/* Content */}
        <h3 className="font-display font-bold text-xl text-on-surface leading-tight mb-1 pr-20">
          {name}
        </h3>
        <p className="text-sm font-body text-on-surface-variant mb-4">
          {restaurantName}
        </p>

        {/* Price row */}
        <div className="flex items-center justify-between">
          <span className="font-display font-extrabold text-2xl text-gradient-warm">
            {price.toFixed(2)}€
          </span>
          <span className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-lg font-bold shadow-ambient group-hover:scale-110 transition-transform duration-200">
            +
          </span>
        </div>
      </article>
    </Link>
  )
}
