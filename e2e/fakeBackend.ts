import type { Page, Request, Route } from '@playwright/test'
import {
  batches, dashboard, inventory, makeOrders, products, SERVER_TRANSITIONS, STAFF_PASSWORD,
  STAFF_TOKEN, STAFF_USERNAME, staffUser, STATUS_DISPLAY, type OrderRead, type Status,
} from './fixtures'

export interface RecordedRequest {
  method: string
  path: string
  body: unknown
  authorization: string | undefined
}

type Reply = { status: number; body: unknown }

const json = (status: number, body: unknown): Reply => ({ status, body })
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
    const origin = new URL(baseURL).origin
    await page.route((url) => url.origin !== origin, async (route) => {
      this.unexpected.push(`request to another host: ${route.request().url()}`)
      await route.abort()
    })
    await page.route('**/api/**', (route) => this.handle(route))
  }

  private async handle(route: Route) {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const recorded: RecordedRequest = {
      method: request.method(),
      path: pathname,
      body: parseBody(request),
      authorization: request.headers()['authorization'],
    }
    this.requests.push(recorded)
    const reply = this.answer(recorded)
    await route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body) })
  }

  private answer(req: RecordedRequest): Reply {
    const key = `${req.method} ${req.path}`
    if (key === 'POST /api/staff/auth/login/') return this.login(req.body)
    if (req.path.startsWith('/api/staff/') && req.authorization !== `Token ${STAFF_TOKEN}`) {
      return json(401, { detail: 'Authentication credentials were not provided.' })
    }
    if (key === 'GET /api/staff/dashboard/') return json(200, dashboard)
    if (key === 'GET /api/staff/orders/') return json(200, [...this.orders.values()])
    if (key === 'GET /api/staff/products/') return json(200, products)
    if (key === 'GET /api/staff/batches/') return json(200, batches)
    if (key === 'GET /api/staff/inventory/') return json(200, inventory)

    const orderPath = /^\/api\/staff\/orders\/(\d+)\/$/.exec(req.path)
    if (orderPath && this.orders.has(Number(orderPath[1]))) {
      const id = Number(orderPath[1])
      if (req.method === 'GET') return json(200, this.order(id))
      if (req.method === 'PATCH') return this.transition(id, req.body)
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
    return json(200, this.order(id))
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
