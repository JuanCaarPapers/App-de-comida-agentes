import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'

import Home                 from './pages/Home'
import Buscar               from './pages/Buscar'
import Restaurante          from './pages/Restaurante'
import Carrito              from './pages/Carrito'
import Login                from './pages/Login'
import Registro             from './pages/Registro'
import ReclamacionNueva     from './pages/ReclamacionNueva'
import ReclamacionEstado    from './pages/ReclamacionEstado'
import ReclamacionResolucion from './pages/ReclamacionResolucion'
import Pedidos              from './pages/Pedidos'
import PanelRestaurante    from './pages/PanelRestaurante'

export default function App() {
  return (
    <AuthProvider>
    <CartProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/"                                  element={<Home />} />
          <Route path="/buscar"                            element={<Buscar />} />
          <Route path="/restaurante/:id"                   element={<Restaurante />} />
          <Route path="/carrito"                           element={<Carrito />} />
          <Route path="/login"                             element={<Login />} />
          <Route path="/registro"                          element={<Registro />} />
          <Route path="/pedidos"                           element={<Pedidos />} />
          <Route path="/panel-restaurante"                 element={<PanelRestaurante />} />
          <Route path="/reclamaciones/nueva"               element={<ReclamacionNueva />} />
          <Route path="/reclamaciones/:id/estado"          element={<ReclamacionEstado />} />
          <Route path="/reclamaciones/:id/resolucion"      element={<ReclamacionResolucion />} />
          <Route path="*"                                  element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
    </AuthProvider>
  )
}
