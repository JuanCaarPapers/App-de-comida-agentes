const BASE = '/gw/v1'

function getToken() {
  return localStorage.getItem('ea_token')
}

function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request(method, path, { json, form } = {}) {
  const headers = { ...authHeaders() }
  let body

  if (json) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    // URLSearchParams for OAuth2 form submissions
    body = new URLSearchParams(form)
    // Content-Type set automatically by browser for URLSearchParams
  }

  const res = await fetch(`${BASE}${path}`, { method, headers, body })
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const msg = data?.detail?.msg || data?.detail || data?.message || `HTTP ${res.status}`
    throw new Error(Array.isArray(msg) ? msg.map(e => e.msg).join(', ') : String(msg))
  }
  return data
}

// ─── Auth ──────────────────────────────────────────────────────────────────
export const auth = {
  register: ({ email, password, full_name, role, restaurant_id }) =>
    request('POST', '/auth/register', { json: { email, password, full_name, role, restaurant_id } }),

  login: ({ email, password }) =>
    request('POST', '/auth/token', {
      form: { username: email, password, grant_type: 'password' },
    }),
}

// ─── Orders ────────────────────────────────────────────────────────────────
export const orders = {
  create: ({ restaurant_id, order_value }) =>
    request('POST', '/users/me/orders', { json: { restaurant_id, order_value } }),

  getByUser: (userId) =>
    request('GET', `/users/${userId}/orders`),
}

// ─── Restaurant ────────────────────────────────────────────────────────────
export const restaurant = {
  getOrders: () =>
    request('GET', '/restaurant/orders'),
}

// ─── Incidents ─────────────────────────────────────────────────────────────
export const incidents = {
  submit: ({ order_id, description, category }) =>
    request('POST', '/incidents/submit', {
      json: {
        order_id,
        description,
        incident_type: category,
        user_id: localStorage.getItem('ea_user_id'),
      },
    }),

  status: (incidentId) =>
    request('GET', `/incidents/${incidentId}/status`),

  result: (incidentId) =>
    request('GET', `/incidents/${incidentId}/result`),
}
