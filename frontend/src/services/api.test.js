// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { auth, incidents } from './api'

function mockJsonResponse(data, ok = true, status = 200) {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(data),
  }
}

describe('services/api', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
  })

  it('auth.login sends OAuth form payload', async () => {
    fetch.mockResolvedValueOnce(mockJsonResponse({ access_token: 'token-123' }))

    await auth.login({ email: 'test@example.com', password: 'secret' })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/gw/v1/auth/token')
    expect(options.method).toBe('POST')
    expect(options.body).toBeInstanceOf(URLSearchParams)
    expect(options.body.get('username')).toBe('test@example.com')
    expect(options.body.get('password')).toBe('secret')
    expect(options.body.get('grant_type')).toBe('password')
  })

  it('incidents.submit includes auth header and user id', async () => {
    localStorage.setItem('ea_token', 'jwt-token')
    localStorage.setItem('ea_user_id', 'u_42')
    fetch.mockResolvedValueOnce(mockJsonResponse({ incident_id: 'i_1' }))

    await incidents.submit({
      order_id: 'o_1',
      description: 'Falta un producto',
      category: 'MISSING_ITEMS',
    })

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/gw/v1/incidents/submit')
    expect(options.headers.Authorization).toBe('Bearer jwt-token')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual({
      order_id: 'o_1',
      description: 'Falta un producto',
      incident_type: 'MISSING_ITEMS',
      user_id: 'u_42',
    })
  })
})
