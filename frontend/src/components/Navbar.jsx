import { useState, useEffect } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const { count } = useCart()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 16)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-surface/95 backdrop-blur-xl shadow-ambient'
          : 'bg-surface/80 backdrop-blur-md'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-sm font-display font-extrabold">
            E
          </span>
          <span className="font-display font-extrabold text-lg text-on-surface tracking-tight">
            Editorial<span className="text-primary"> Appetition</span>
          </span>
        </Link>

        {/* Nav links */}
        <nav className="hidden md:flex items-center gap-1">
          {[
            { to: '/', label: 'Inicio' },
            { to: '/buscar', label: 'Explorar' },
            ...(user && user.role !== 'RESTAURANT' ? [{ to: '/pedidos', label: 'Mis pedidos' }] : []),
            ...(user?.role === 'RESTAURANT' ? [{ to: '/panel-restaurante', label: 'Mi restaurante' }] : []),
          ].map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `px-4 py-2 rounded-full text-sm font-body font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-surface-container text-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {/* Cart */}
          <Link
            to="/carrito"
            className="relative flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors duration-200"
          >
            <CartIcon />
            <span className="text-sm font-body font-medium text-on-surface hidden sm:block">
              Carrito
            </span>
            {count > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-primary to-primary-container text-white text-xs font-display font-bold flex items-center justify-center">
                {count > 9 ? '9+' : count}
              </span>
            )}
          </Link>

          {/* Auth */}
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:block text-sm font-body text-on-surface-variant truncate max-w-[120px]">
                {user.full_name || user.email?.split('@')[0]}
              </span>
              <button
                onClick={handleLogout}
                className="btn-tertiary text-sm px-3 py-2"
              >
                Salir
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary text-sm px-5 py-2">
              Entrar
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-on-surface">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
      <line x1="3" y1="6" x2="21" y2="6"/>
      <path d="M16 10a4 4 0 01-8 0"/>
    </svg>
  )
}
