// Staff API client for the mill console. Talks to the backend `/api/staff/` endpoints
// (staff app). The dev server proxies /api -> http://localhost:8000 (see vite.config.ts).
//
// Auth model: sign in once with username+password, receive a token, store it, and send
// `Authorization: Token <key>` on every later request. The token lives in localStorage so
// a page refresh keeps you signed in.

import type { OrderStatus } from './transitions'

export interface StaffUser {
  id: number
  username: string
  email: string
  first_name: string
  is_staff: boolean
}

export interface SignupInput {
  first_name: string
  email: string
  username: string
  password: string
  password_confirm: string
}

export interface OrderItem {
  id: number
  product_name: string
  variant_sku: string | null
  quantity: number
  unit_price: string
  line_total: string
  form?: string
  pack_size_grams?: number
  lot_code?: string | null
}

export interface Order {
  id: number
  code: string
  status: OrderStatus
  status_display: string
  payment_method: string
  ship_name: string
  ship_city: string
  ship_state: string
  subtotal: string
  discount: string
  shipping: string
  total: string
  items: OrderItem[]
  created_at: string
  reserved_kg?: string
  // GST charged on the order, decided by the server. Absent on older API versions.
  tax?: string
}

const TOKEN_KEY = 'jaggery_staff_token'

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string): void => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY)

/** Thrown when the server says we're not signed in / not allowed (401 or 403). */
export class AuthError extends Error {}

function authHeaders(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Token ${token}` } : {}
}

const FIELD_LABELS: Record<string, string> = {
  first_name: 'Name',
  email: 'Work email',
  username: 'Username',
  password: 'Password',
  password_confirm: 'Confirm password',
  name: 'Product name',
  jaggery_type: 'Jaggery type',
  subtitle: 'Subtitle',
  description: 'Description',
  sku: 'SKU',
  form: 'Form',
  pack_size_grams: 'Pack size',
  price: 'Price',
  mrp: 'MRP',
  is_sample: 'Sample pack',
  batch_code: 'Batch code',
  manufactured_on: 'Manufactured on',
  expires_on: 'Expires on',
  pressed_kg: 'Pressed kilograms',
  remaining_kg: 'Remaining kilograms',
  variant: 'Variant',
  batch: 'Lot',
  quantity: 'Pack quantity',
}

function scalarMessage(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.find((item): item is string => typeof item === 'string')
  return undefined
}

function labelOf(field: string): string {
  if (FIELD_LABELS[field]) return FIELD_LABELS[field]
  const words = field.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

type MessagePath = Array<string | number>

function pathLabel(path: MessagePath): string {
  if (path[0] === 'variants' && typeof path[1] === 'number') {
    const field = typeof path[2] === 'string' && path[2] !== 'non_field_errors'
      ? ` ${labelOf(path[2])}`
      : ''
    return `Variant ${path[1] + 1}${field}`
  }
  if (path.length === 1 && path[0] === 'non_field_errors') return ''
  return path
    .filter((part): part is string => typeof part === 'string')
    .map(labelOf)
    .join(' ')
}

function nestedMessage(value: unknown, path: MessagePath, depth = 0): string | undefined {
  if (depth > 4) return undefined
  const direct = scalarMessage(value)
  if (direct) {
    const label = pathLabel(path)
    return label ? `${label}: ${direct}` : direct
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const nextPath = path[0] === 'variants' ? [...path, index] : path
      const found = nestedMessage(value[index], nextPath, depth + 1)
      if (found) return found
    }
    return undefined
  }
  if (!value || typeof value !== 'object') return undefined
  for (const [field, child] of Object.entries(value as Record<string, unknown>)) {
    const found = nestedMessage(child, [...path, field], depth + 1)
    if (found) return found
  }
  return undefined
}

async function detailOf(res: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await res.json()
    const direct = scalarMessage(data)
    if (direct) return direct
    if (!data || typeof data !== 'object' || Array.isArray(data)) return fallback

    const record = data as Record<string, unknown>
    for (const key of ['detail', 'message']) {
      const message = scalarMessage(record[key])
      if (message) return message
    }
    for (const [field, value] of Object.entries(record)) {
      const message = nestedMessage(value, [field])
      if (message) return message
    }
    return fallback
  } catch {
    return fallback
  }
}

export async function login(
  username: string,
  password: string,
): Promise<{ token: string; user: StaffUser }> {
  const res = await fetch('/api/staff/auth/login/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!res.ok) {
    throw new Error(await detailOf(res, `Sign-in failed (${res.status}).`))
  }
  return res.json()
}

export async function signup(
  input: SignupInput,
): Promise<{ token: string; user: StaffUser }> {
  const res = await fetch('/api/staff/auth/signup/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!res.ok) {
    throw new Error(await detailOf(res, `Signup failed (${res.status}).`))
  }
  return res.json()
}

export async function fetchOrder(id: number): Promise<Order> {
  const res = await fetch(`/api/staff/orders/${id}/`, { headers: authHeaders() })
  if (res.status === 401 || res.status === 403) {
    throw new AuthError(await detailOf(res, 'Your session has expired. Please sign in again.'))
  }
  if (!res.ok) {
    throw new Error(await detailOf(res, `Could not load the order (${res.status}).`))
  }
  return res.json()
}

export async function fetchOrders(): Promise<Order[]> {
  const res = await fetch('/api/staff/orders/', { headers: authHeaders() })
  if (res.status === 401 || res.status === 403) {
    throw new AuthError(await detailOf(res, 'Your session has expired. Please sign in again.'))
  }
  if (!res.ok) {
    throw new Error(await detailOf(res, `Could not load orders (${res.status}).`))
  }
  return res.json()
}

export async function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  const res = await fetch(`/api/staff/orders/${id}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ status }),
  })
  if (res.status === 401 || res.status === 403) {
    throw new AuthError(await detailOf(res, 'Your session has expired. Please sign in again.'))
  }
  if (!res.ok) {
    throw new Error(await detailOf(res, `Could not update the order (${res.status}).`))
  }
  return res.json()
}

// --- Generic authed request ------------------------------------------------
// Every staff resource below shares the same envelope: attach the token, turn 401/403
// into an AuthError (so the UI can bounce to sign-in), other failures into an Error with
// the server's detail message, and parse JSON. `request` captures that once so each
// endpoint function is a one-liner. A 204 (no body, e.g. DELETE) resolves to undefined.
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/staff/${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...init.headers },
  })
  if (res.status === 401 || res.status === 403) {
    throw new AuthError(await detailOf(res, 'Your session has expired. Please sign in again.'))
  }
  if (!res.ok) {
    throw new Error(await detailOf(res, `Request failed (${res.status}).`))
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

// --- Products (catalog management) -----------------------------------------
export interface Variant {
  id: number
  sku: string | null
  form: string
  form_display: string
  pack_size_grams: number
  price: string
  mrp: string
  is_sample: boolean
  is_active: boolean
}
export interface StaffProduct {
  id: number
  name: string
  jaggery_type: string
  jaggery_type_display: string
  description: string
  is_published: boolean
  variants: Variant[]
  subtitle?: string
  use_cases?: string[]
  rating?: string
  review_count?: number
  // GST percentage as a decimal string, e.g. "5.00".
  gst_rate?: string
}

export interface ProductVariantInput {
  sku: string
  form: string
  pack_size_grams: number
  price: string
  mrp: string
  is_sample: boolean
}

export interface ProductCreateInput {
  name: string
  jaggery_type: string
  subtitle: string
  description: string
  variants: ProductVariantInput[]
  // Optional: the server defaults to 5 when omitted.
  gst_rate?: string
}

export const fetchProducts = () => request<StaffProduct[]>('products/')
export const createProduct = (data: ProductCreateInput) =>
  request<StaffProduct>('products/', { method: 'POST', body: JSON.stringify(data) })
export const publishProduct = (id: number) =>
  request<StaffProduct>(`products/${id}/publish/`, { method: 'POST' })
export const unpublishProduct = (id: number) =>
  request<StaffProduct>(`products/${id}/unpublish/`, { method: 'POST' })
export const setProductGstRate = (id: number, gst_rate: string) =>
  request<StaffProduct>(`products/${id}/gst-rate/`, {
    method: 'PATCH',
    body: JSON.stringify({ gst_rate }),
  })

// --- Batches & inventory ----------------------------------------------------
export interface Batch {
  id: number
  batch_code: string
  manufactured_on: string
  expires_on: string
  purity_note: string
  is_expired: boolean
  pressed_kg: string
  remaining_kg: string
  status: 'OPEN' | 'CLOSED'
}
export interface BatchCreateInput {
  batch_code: string
  manufactured_on: string
  expires_on: string
  purity_note?: string
  pressed_kg: string
  remaining_kg: string
  status: 'OPEN' | 'CLOSED'
}
export interface InventoryItem {
  id: number
  variant: number
  variant_label: string
  batch: number
  batch_code: string
  product_name: string
  sku: string | null
  form: string
  pack_size_grams: number
  quantity: number
  allocated_kg: string
  is_sellable: boolean
  updated_at: string
}
export interface InventoryCreateInput {
  variant: number
  batch: number
  quantity: number
}

export const fetchBatches = () => request<Batch[]>('batches/')
export const createBatch = (data: BatchCreateInput) =>
  request<Batch>('batches/', { method: 'POST', body: JSON.stringify(data) })
export const closeBatch = (id: number) => request<Batch>(`batches/${id}/close/`, { method: 'POST' })
export const fetchInventory = () => request<InventoryItem[]>('inventory/')
export const createInventory = (data: InventoryCreateInput) =>
  request<InventoryItem>('inventory/', { method: 'POST', body: JSON.stringify(data) })
export const adjustInventory = (id: number, quantity: number) =>
  request<InventoryItem>(`inventory/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })

// --- Compliance (lab reports) ----------------------------------------------
export interface LabReport {
  id: number
  batch: number
  batch_code: string
  lab_name: string
  report_date: string
  sulphur_detected: boolean
  sulphur_label: string
  moisture_pct: string | null
  best_before: string | null
  fssai_licence: string
  is_cleared: boolean
}

export interface LabReportCreateInput {
  batch: number
  lab_name: string
  report_date: string
  sulphur_detected: boolean
  moisture_pct: string | null
  best_before: string | null
  fssai_licence: string
  is_cleared: boolean
}

export const fetchLabReports = () => request<LabReport[]>('lab-reports/')
export const createLabReport = (data: LabReportCreateInput) =>
  request<LabReport>('lab-reports/', { method: 'POST', body: JSON.stringify(data) })
export const setLabReportCleared = (id: number, is_cleared: boolean) =>
  request<LabReport>(`lab-reports/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ is_cleared }),
  })

// --- Discounts (coupons) ----------------------------------------------------
export interface Coupon {
  id: number
  code: string
  percent_off: number | null
  amount_off: string | null
  min_subtotal: string
  is_active: boolean
  // Advertised on the storefront (public GET /api/offers/). Display only: a
  // hidden coupon still works at checkout.
  is_public: boolean
}

export const fetchCoupons = () => request<Coupon[]>('coupons/')
export const createCoupon = (data: Partial<Coupon>) =>
  request<Coupon>('coupons/', { method: 'POST', body: JSON.stringify(data) })
export const setCouponActive = (id: number, is_active: boolean) =>
  request<Coupon>(`coupons/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active }),
  })
export const setCouponPublic = (id: number, is_public: boolean) =>
  request<Coupon>(`coupons/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify({ is_public }),
  })
export const deleteCoupon = (id: number) =>
  request<void>(`coupons/${id}/`, { method: 'DELETE' })

// --- Overview and lot-record read models ---------------------------------
export interface Dashboard {
  orders_today: { total: number; paid: number; cod: number }
  revenue_today: string
  open_lot: { id: number; code: string; product_names: string[]; pressed_kg: string; remaining_kg: string; percent_left: number } | null
  low_stock_skus: number
  near_expiry_lots: number
  unallocated_lots: number
  queue: { id: number; code: string; customer_name: string; items: number; items_summary: string; value: string; status: string; status_display: string }[]
  alerts: { kind: string; message: string; resource_id?: number }[]
}
export const fetchDashboard = () => request<Dashboard>('dashboard/')

// --- Sales -------------------------------------------------------------------
export type SalesPeriod = 'today' | 'week' | 'month' | 'custom'
export type SalesGroup = 'day' | 'week' | 'month'
export type PaymentType = 'CASH' | 'UPI' | 'CARD' | 'NETBANKING' | 'OTHER_ONLINE'
/** A number of the sales page whose orders can be opened. */
export type SalesSet =
  | 'TOTAL' | 'ORDERS' | PaymentType | 'REFUNDS' | 'CASH_TO_COLLECT' | 'CASH_UNDATED'
  | 'OUTSIDE_PAID' | 'OUTSIDE_GIVEN_BACK' | 'CUSTOMERS' | 'NEW_CUSTOMERS' | OrderStatus

export interface SalesQuery {
  period: SalesPeriod
  first_day?: string
  last_day?: string
  group?: SalesGroup
}
// contract: StaffSalesAmount
export interface SalesAmount { orders: number; amount: string }
// contract: StaffSalesSummary
export interface SalesSummary {
  first_day: string
  last_day: string
  total_sales: string
  orders: number
  average_order: string
  gst: string
  customers: number
  new_customers: number
}
// contract: StaffSalesBar
export interface SalesBar extends SalesAmount { first_day: string; last_day: string }
// contract: StaffSales
export interface Sales {
  group: SalesGroup
  current: SalesSummary
  previous: SalesSummary
  payment_types: (SalesAmount & { type: PaymentType })[]
  refunds: SalesAmount
  cash_to_collect: SalesAmount
  outside_sales: { paid: SalesAmount; given_back: SalesAmount }
  undated_cash: SalesAmount
  chart: SalesBar[]
  statuses: { status: OrderStatus; status_display: string; orders: number }[]
}
export interface SalesOrdersQuery { set: SalesSet; first_day: string; last_day: string }
// contract: StaffSalesOrders
export interface SalesOrders {
  count: number
  amount: string
  rows: {
    order: number
    code: string
    customer_name: string
    happened_at: string
    kind: string
    status: OrderStatus
    status_display: string
    amount: string
  }[]
}
export const fetchSales = (query: SalesQuery) =>
  request<Sales>(`sales/?${new URLSearchParams({ ...query })}`)
export const fetchSalesOrders = (query: SalesOrdersQuery) =>
  request<SalesOrders>(`sales/orders/?${new URLSearchParams({ ...query })}`)

// --- Customers (read only) -----------------------------------------------------
export type CustomerSort = 'NEWEST' | 'LAST_ORDER' | 'SPENT'
// contract: StaffCustomerSearch
export interface CustomerSearch { search: string; sort: CustomerSort; page: number }
// contract: StaffCustomerRow
export interface CustomerRow {
  id: number
  name: string
  phone_last4: string
  city: string
  joined_at: string
  orders: number
  spent: string
  last_order_at: string | null
}
// contract: StaffCustomerPage
export interface CustomerPage { count: number; page: number; page_size: number; results: CustomerRow[] }
// contract: StaffOrderAddress
export interface CustomerAddress {
  name: string
  phone: string
  line: string
  city: string
  pincode: string
  state: string
}
// contract: StaffCustomer
export interface Customer {
  id: number
  name: string
  phone: string
  joined_at: string
  consents: { purpose: string; purpose_display: string; granted: boolean; answered_at: string }[]
  totals: { orders: number; spent: string; cancelled_orders: number; refunded: string }
  saved_addresses: (CustomerAddress & { id: number })[]
  order_addresses: CustomerAddress[]
  orders: {
    id: number
    code: string
    created_at: string
    amount: string
    payment_method_display: string
    payment_display: string
    status: OrderStatus
    status_display: string
  }[]
}
// The search goes in the body: it can be a phone number, and addresses are logged.
export const searchCustomers = (query: CustomerSearch) =>
  request<CustomerPage>('customers/search/', { method: 'POST', body: JSON.stringify(query) })
export const fetchCustomer = (id: number) => request<Customer>(`customers/${id}/`)

export interface LotOrigin { id: number; batch: number; mill: string; farms: string }
export interface ProductionStep { id: number; batch: number; label: string; detail: string; happened_on: string }
export interface LotRecord {
  id: number; code: string; status: 'OPEN' | 'CLOSED'; pressed_on: string; best_before: string
  pressed_kg: string; remaining_kg: string; percent_left: number; purity_note: string
  lab: LabReport | null; origin: LotOrigin | null; production_log: ProductionStep[]
  allocations: { sku: string | null; product_name: string; form: string; pack_size_grams: number; packs: number; allocated_kg: string }[]
}
export const fetchLotRecord = (id: number) => request<LotRecord>(`batches/${id}/lot-record/`)

export interface WholesaleQuote {
  id: number; business_name: string; contact_name: string; phone: string; email: string
  quantity_kg: string; product_form: string; status: 'NEW' | 'QUOTED' | 'WON' | 'CLOSED'
  status_display: string; quote_value: string | null; expires_on: string | null; notes: string; created_at: string
}
export const fetchWholesaleQuotes = () => request<WholesaleQuote[]>('wholesale-quotes/')
export const updateWholesaleQuote = (id: number, data: Partial<WholesaleQuote>) => request<WholesaleQuote>(`wholesale-quotes/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
