import type { Page, Request, Route } from '@playwright/test'
import {
  batches, dashboard, inventory, makeOrders, MILL_REASONS, paymentOf, type Refund, products, SERVER_TRANSITIONS, STAFF_PASSWORD,
  STAFF_TOKEN, STAFF_USERNAME, staffUser, STATUS_DISPLAY, type OrderRead, type Status,
} from './fixtures'

export interface RecordedRequest {
  method: string
  path: string
  body: unknown
  authorization: string | undefined
}

type Reply = { status: number; contentType: string; body: string }

const json = (status: number, body: unknown): Reply =>
  ({ status, contentType: 'application/json', body: JSON.stringify(body) })
// Django answers an unhandled error with an HTML page, not JSON.
const serverError = (): Reply =>
  ({ status: 500, contentType: 'text/html', body: '<h1>Server Error (500)</h1>' })
const paise = (rupees: string) => Math.round(Number(rupees) * 100)
const isStatus = (value: unknown): value is Status =>
  typeof value === 'string' && value in STATUS_DISPLAY

// Stands in for jagagery-backend in the browser tests. It answers only the endpoints
// below, with contract-shaped fixtures, and behaves like the real views where the
// console depends on it: sign-in errors, the staff token, and the order transition
// rule. Any other API call, or a request to another host, is recorded in
// `unexpected` and fails the test (see e2e/test.ts), so a new endpoint cannot pass
// silently.
export class FakeBackend {
  readonly requests: RecordedRequest[] = []
  readonly unexpected: string[] = []
  private readonly orders = new Map<number, OrderRead>(makeOrders().map((o) => [o.id, o]))
  private readonly refunds = new Map<number, Refund[]>()
  private readonly warnings: { kind: string; message: string; resource_id: number }[] = []
  private readonly failing = new Set<string>()
  private tokenValid = true
  private refundsWork = true
  private origin = ''

  /** The next `METHOD /path` request gets a 500, as an unhandled server error would. */
  failNext(key: string) {
    this.failing.add(key)
  }

  /** The staff token stops working (expired or revoked on the server). */
  revokeToken() {
    this.tokenValid = false
  }

  /** Razorpay refuses refunds from now on, or takes them again. */
  setRefundsWork(work: boolean) {
    this.refundsWork = work
  }

  /** The dashboard says that this order's payment needs a person. */
  warnAboutPayment(id: number) {
    this.warnings.push({ kind: 'PAYMENT', message: `JAG-${id} needs a refund of ₹100.00`, resource_id: id })
  }

  /** Return and forget the unexpected calls, for a test that makes one on purpose. */
  takeUnexpected(): string[] {
    return this.unexpected.splice(0)
  }

  /** Change an order on the server only, as another staff member would. */
  setServerStatus(id: number, status: Status) {
    const current = this.order(id)
    this.orders.set(id, { ...current, status, status_display: STATUS_DISPLAY[status] })
  }

  order(id: number): OrderRead {
    const found = this.orders.get(id)
    if (!found) throw new Error(`fixture has no order ${id}`)
    return found
  }

  /** Every request that changes data, sign-in excluded. */
  writes(): RecordedRequest[] {
    return this.requests.filter((r) => r.method !== 'GET' && r.path !== '/api/staff/auth/login/')
  }

  async attach(page: Page, baseURL: string) {
    this.origin = new URL(baseURL).origin
    await page.route((url) => url.origin !== this.origin, (route) => this.refuseOtherHost(route))
    // Playwright tries the newest route first, so this one also sees API calls to other
    // hosts; it hands them to the same refusal.
    await page.route('**/api/**', (route) => this.handle(route))
  }

  private async refuseOtherHost(route: Route) {
    this.unexpected.push(`request to another host: ${route.request().method()} ${route.request().url()}`)
    await route.abort()
  }

  private async handle(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== this.origin) return this.refuseOtherHost(route)
    const { pathname } = url
    const recorded: RecordedRequest = {
      method: request.method(),
      path: pathname,
      body: parseBody(request),
      authorization: request.headers()['authorization'],
    }
    this.requests.push(recorded)
    await route.fulfill(this.answer(recorded))
  }

  private answer(req: RecordedRequest): Reply {
    const key = `${req.method} ${req.path}`
    if (this.failing.delete(key)) return serverError()
    if (key === 'POST /api/staff/auth/login/') return this.login(req.body)
    if (req.path.startsWith('/api/staff/')) {
      if (req.authorization === undefined) return json(401, { detail: 'Authentication credentials were not provided.' })
      if (req.authorization !== `Token ${STAFF_TOKEN}` || !this.tokenValid) return json(401, { detail: 'Invalid token.' })
    }
    if (key === 'GET /api/staff/dashboard/') return json(200, { ...dashboard, alerts: [...dashboard.alerts, ...this.warnings] })
    if (key === 'GET /api/staff/orders/') return json(200, [...this.orders.values()])
    if (key === 'GET /api/staff/products/') return json(200, products)
    if (key === 'GET /api/staff/batches/') return json(200, batches)
    if (key === 'GET /api/staff/inventory/') return json(200, inventory)

    const orderPath = /^\/api\/staff\/orders\/(\d+)\/$/.exec(req.path)
    if (orderPath && this.orders.has(Number(orderPath[1]))) {
      const id = Number(orderPath[1])
      if (req.method === 'GET') return json(200, this.detail(id))
      if (req.method === 'PATCH') return this.transition(id, req.body)
    }

    const refundPath = /^\/api\/staff\/orders\/(\d+)\/refund\/$/.exec(req.path)
    if (req.method === 'POST' && refundPath && this.orders.has(Number(refundPath[1]))) {
      return this.refundPart(Number(refundPath[1]), req.body)
    }

    const cancelPath = /^\/api\/staff\/orders\/(\d+)\/(cancel|retry-refund)\/$/.exec(req.path)
    if (req.method === 'POST' && cancelPath && this.orders.has(Number(cancelPath[1]))) {
      const id = Number(cancelPath[1])
      return cancelPath[2] === 'cancel' ? this.cancel(id, req.body) : this.refund(id)
    }

    const message = `the fake backend has no route for ${key}`
    this.unexpected.push(message)
    return json(501, { detail: message })
  }

  // staff/views.py StaffLoginView: a wrong password or unknown user is a 400.
  private login(body: unknown): Reply {
    const { username, password } = (body ?? {}) as { username?: unknown; password?: unknown }
    if (username === STAFF_USERNAME && password === STAFF_PASSWORD) {
      return json(200, { token: STAFF_TOKEN, user: staffUser })
    }
    return json(400, { detail: 'Invalid username or password.' })
  }

  // staff/views.py StaffOrderViewSet.update: an unknown value or an illegal move is a 400.
  private transition(id: number, body: unknown): Reply {
    const next = (body ?? {}) as { status?: unknown }
    if (!isStatus(next.status)) return json(400, { status: [`"${String(next.status)}" is not a valid choice.`] })
    const current = this.order(id)
    if (next.status !== current.status && !SERVER_TRANSITIONS[current.status].includes(next.status)) {
      return json(400, { detail: `Cannot move an order from ${current.status} to ${next.status}.` })
    }
    this.setServerStatus(id, next.status)
    return json(200, this.detail(id))
  }

  // staff/views.py StaffOrderViewSet.cancel: until the order is shipped, with a reason.
  private cancel(id: number, body: unknown): Reply {
    const { reason, note } = (body ?? {}) as { reason?: string; note?: string }
    const reason_display = reason && MILL_REASONS[reason]
    if (!reason_display) return json(400, { reason: [`"${String(reason)}" is not a valid choice.`] })
    const current = this.order(id)
    if (!SERVER_TRANSITIONS[current.status].includes('CANCELLED')) {
      return json(400, { detail: `This order is ${current.status_display.toLowerCase()}, so it can no longer be cancelled.` })
    }
    this.setServerStatus(id, 'CANCELLED')
    this.orders.set(id, {
      ...this.order(id),
      cancellation: {
        cancelled_by: 'MILL', cancelled_by_display: 'The mill', staff_name: staffUser.first_name,
        reason, reason_display, note: note ?? '', cancelled_at: '2026-12-24T19:40:00Z',
      },
    })
    return this.refund(id)
  }

  private refund(id: number): Reply {
    const current = this.order(id)
    this.orders.set(id, {
      ...current,
      refund_state: this.refundsWork ? 'ON_ITS_WAY' : 'BEING_ARRANGED',
      refund_state_display: this.refundsWork ? 'On its way' : 'Being arranged',
      refund_due: this.refundsWork ? '0.00' : current.total,
    })
    return json(200, this.detail(id))
  }

  /** StaffOrderDetail: the order with its payment. */
  private detail(id: number) {
    const order = this.order(id)
    const refunds = this.refunds.get(id) ?? []
    const payment = paymentOf(order)
    const left = paise(payment.refundable_amount) - refunds.reduce((sum, refund) => sum + paise(refund.amount), 0)
    return { ...order, payment: { ...payment, refunds, refundable_amount: (left / 100).toFixed(2) } }
  }

  // staff/views.py StaffOrderViewSet.refund: never more than is left, one refund for one key.
  private refundPart(id: number, body: unknown): Reply {
    const { request_key = '', amount, reason = '' } = (body ?? {}) as Record<string, string | undefined>
    const { refundable_amount } = this.detail(id).payment
    const known = this.refunds.get(id) ?? []
    const repeated = known.find((refund) => refund.request_key === request_key)
    if (repeated) return json(200, repeated)
    if (paise(amount ?? refundable_amount) > paise(refundable_amount)) {
      return json(400, { detail: `At most ₹${refundable_amount} can be refunded.` })
    }
    const refund: Refund = {
      id: known.length + 1, amount: amount ?? refundable_amount, status: 'PENDING', status_display: 'Pending',
      reason, razorpay_refund_id: 'rfnd_test_1', created_at: '2026-12-24T19:40:00Z', request_key,
      requested_by_name: staffUser.first_name,
    }
    this.refunds.set(id, [...known, refund])
    return json(201, refund)
  }
}

function parseBody(request: Request): unknown {
  const raw = request.postData()
  if (raw === null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}
