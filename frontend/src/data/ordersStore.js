/**
 * ordersStore.js
 * Persiste los pedidos del usuario en localStorage (clave 'ea_orders_{userId}').
 * Se actualiza con cada pedido confirmado y se usa en el historial.
 */

const key = userId => `ea_orders_${userId}`

/**
 * Guarda un pedido nuevo al principio de la lista del usuario.
 * Si ya existe un pedido con el mismo order_id lo reemplaza.
 */
export function saveOrder(userId, order) {
  if (!userId || !order?.order_id) return
  const list = loadOrders(userId)
  const filtered = list.filter(o => o.order_id !== order.order_id)
  const updated = [{ ...order, _saved_at: new Date().toISOString() }, ...filtered]
  try {
    localStorage.setItem(key(userId), JSON.stringify(updated))
  } catch {
    // localStorage lleno — ignorar
  }
}

/**
 * Devuelve todos los pedidos guardados para un usuario, más recientes primero.
 */
export function loadOrders(userId) {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(key(userId))
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

/**
 * Fusiona los pedidos de la API con los del store local.
 * - La API es la fuente de verdad: sus datos sobreescriben los locales.
 * - Los pedidos locales que no están en la API se añaden al final.
 */
export function mergeOrders(apiOrders, localOrders) {
  const apiIds  = new Set(apiOrders.map(o => o.order_id))
  const onlyLocal = localOrders.filter(o => !apiIds.has(o.order_id))
  return [...apiOrders, ...onlyLocal]
}

/**
 * Elimina todos los pedidos locales del usuario (útil en logout).
 */
export function clearOrders(userId) {
  if (!userId) return
  localStorage.removeItem(key(userId))
}
