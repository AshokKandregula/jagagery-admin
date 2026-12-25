import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AuthError,
  clearToken,
  createBatch,
  createInventory,
  createLabReport,
  createProduct,
  fetchOrders,
  fetchProduct,
  fetchProductLabel,
  login,
  saveProductLabel,
  refundOrder,
  RefusedError,
  setProductGstRate,
  setToken,
  signup,
  updateOrderStatus,
} from './staffApi'

// A tiny helper to fake fetch's Response for a given status + JSON body.
function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

describe('staffApi', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })
  afterEach(() => {
    clearToken()
  })

  it('tells a refusal, after which nothing was done, from any other failure', async () => {
    const ask = () => refundOrder(7, { request_key: 'refund-key-1' })
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    fetchMock.mockResolvedValueOnce(jsonResponse(400, { detail: 'At most ₹1.00 can be refunded.' }))
    await expect(ask()).rejects.toThrow(new RefusedError('At most ₹1.00 can be refunded.'))
    fetchMock.mockResolvedValueOnce(jsonResponse(503, { detail: 'Razorpay did not answer.' }))
    const failure = await ask().catch((err: unknown) => err)
    expect(failure).toBeInstanceOf(Error)
    expect(failure).not.toBeInstanceOf(RefusedError)
  })

  it('login posts credentials and returns the token + user', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(200, { token: 'abc', user: { username: 'mill' } }))

    const result = await login('mill', 'pw')

    expect(result.token).toBe('abc')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/auth/login/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ username: 'mill', password: 'pw' })
  })

  it('login surfaces the server detail message on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(400, { detail: 'Invalid username or password.' }),
    )
    await expect(login('mill', 'wrong')).rejects.toThrow('Invalid username or password.')
  })

  it('signup posts first-staff details and returns the token + user', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(201, { token: 'new-token', user: { username: 'mill-lead' } }))
    const input = {
      first_name: 'Ashok',
      email: 'ashok@example.com',
      username: 'mill-lead',
      password: 'Cane-River-2026!',
      password_confirm: 'Cane-River-2026!',
    }

    const result = await signup(input)

    expect(result.token).toBe('new-token')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/auth/signup/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(input)
  })

  it('signup labels a DRF field-validation message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(400, { password: ['This password is too common.'] }),
    )

    await expect(signup({
      first_name: 'Ashok',
      email: 'ashok@example.com',
      username: 'mill-lead',
      password: 'password',
      password_confirm: 'password',
    })).rejects.toThrow('Password: This password is too common.')
  })

  it('fetchOrders sends the stored token in the Authorization header', async () => {
    setToken('tok-123')
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(200, []))

    await fetchOrders()

    const [, init] = fetchMock.mock.calls[0]
    expect((init?.headers as Record<string, string>).Authorization).toBe('Token tok-123')
  })

  it('fetchOrders throws AuthError on 403 (signed in, but not staff)', async () => {
    setToken('tok-123')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(403, { detail: 'Staff access required.' }),
    )
    await expect(fetchOrders()).rejects.toBeInstanceOf(AuthError)
  })

  it('updateOrderStatus PATCHes the chosen status', async () => {
    setToken('tok-123')
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(200, { id: 1, status: 'PACKED' }))

    const updated = await updateOrderStatus(1, 'PACKED')

    expect(updated.status).toBe('PACKED')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/orders/1/')
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(init?.body as string)).toEqual({ status: 'PACKED' })
  })

  it('createProduct posts the nested draft and labels nested DRF errors', async () => {
    setToken('tok-123')
    const payload = {
      name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE', subtitle: '', description: '',
      variants: [{ sku: '', form: 'BLOCK', pack_size_grams: 500, price: '180', mrp: '210', is_sample: false }],
    }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse(201, { id: 1, ...payload, is_published: false }),
    )

    await createProduct(payload)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/products/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(payload)

    fetchMock.mockResolvedValueOnce(jsonResponse(400, {
      variants: [{}, { sku: ['This SKU is already used.'] }],
    }))
    await expect(createProduct(payload)).rejects.toThrow('Variant 2 SKU: This SKU is already used.')
  })

  it.each([401, 403])('createProduct maps %s to AuthError', async (status) => {
    setToken('expired-token')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(status, { detail: 'Staff access required.' }),
    )

    await expect(createProduct({
      name: 'Fresh Jaggery', jaggery_type: 'SUGARCANE', subtitle: '', description: '',
      variants: [{ sku: '', form: 'BLOCK', pack_size_grams: 500, price: '180', mrp: '210', is_sample: false }],
    })).rejects.toBeInstanceOf(AuthError)
  })

  it('createLabReport posts the release-gate evidence', async () => {
    setToken('tok-123')
    const payload = {
      batch: 2, lab_name: 'Envirocare', report_date: '2026-08-21',
      sulphur_detected: false, moisture_pct: '4.1', best_before: '2027-08-21',
      fssai_licence: '10021003000456', is_cleared: true,
    }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(201, { id: 2, batch_code: 'AJ-2', sulphur_label: 'Not detected', ...payload }),
    )

    await createLabReport(payload)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/lab-reports/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(payload)
  })

  it('createBatch posts a product-neutral lot', async () => {
    setToken('tok-123')
    const payload = {
      batch_code: 'AJ-2', manufactured_on: '2026-08-21', expires_on: '2027-08-21',
      purity_note: '', pressed_kg: '100', remaining_kg: '100', status: 'OPEN' as const,
    }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(201, { id: 2, is_expired: false, ...payload }),
    )

    await createBatch(payload)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/batches/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(payload)
    expect(JSON.parse(init?.body as string)).not.toHaveProperty('product')
  })

  it('createInventory links an existing variant and lot', async () => {
    setToken('tok-123')
    const payload = { variant: 7, batch: 2, quantity: 40 }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(201, { id: 3, ...payload, product_name: 'Fresh Jaggery' }),
    )

    await createInventory(payload)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/inventory/')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(payload)
  })

  it('surfaces duplicate-allocation guidance without an unrelated form label', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(400, {
      non_field_errors: ['This allocation already exists; adjust the existing allocation.'],
    }))

    await expect(createInventory({ variant: 7, batch: 2, quantity: 40 })).rejects.toHaveProperty(
      'message', 'This allocation already exists; adjust the existing allocation.',
    )
  })

  it('setProductGstRate PATCHes the rate to the product gst-rate endpoint', async () => {
    setToken('tok-123')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(200, { id: 4, name: 'Fresh Jaggery', gst_rate: '12.00' }),
    )

    const updated = await setProductGstRate(4, '12')

    expect(updated.gst_rate).toBe('12.00')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/products/4/gst-rate/')
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(init?.body as string)).toEqual({ gst_rate: '12' })
    expect((init?.headers as Record<string, string>).Authorization).toBe('Token tok-123')
  })
})

describe('product label facts', () => {
  it('puts the whole form to the label path of the product', async () => {
    const stored = { country_of_origin: 'India', organic_certificate: null, problem: '' }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      { ok: true, status: 200, json: async () => stored } as Response,
    )
    const input = { country_of_origin: 'India', organic_certificate: null }

    expect(await saveProductLabel(7, input)).toEqual(stored)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/staff/products/7/label/')
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(String(init?.body))).toEqual(input)
  })

  it('names the certificate field a refusal is about', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false, status: 400,
      json: async () => ({ organic_certificate: { valid_until_on: ['Date has wrong format.'] } }),
    } as Response)
    await expect(saveProductLabel(7, { country_of_origin: '', organic_certificate: null }))
      .rejects.toThrow('Last valid day: Date has wrong format.')
  })

  it('reads the product and its label from their own paths', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      { ok: true, status: 200, json: async () => ({}) } as Response,
    )
    await fetchProduct(7)
    await fetchProductLabel(7)
    expect(fetchMock.mock.calls.map(([url]) => url))
      .toEqual(['/api/staff/products/7/', '/api/staff/products/7/label/'])
  })
})
