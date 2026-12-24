// Fixture data for the fake backend. Every object has exactly the fields of its
// schema in the hub contract (jagagery/contract/openapi.yaml), named and typed as
// the contract names them; the schema name is on each block. All values are fake.

export const STAFF_USERNAME = 'mill-lead'
export const STAFF_PASSWORD = 'e2e-fake-password'
export const STAFF_TOKEN = 'e2e-fake-token-not-a-secret'

// StaffUser
export const staffUser = {
  id: 7,
  username: STAFF_USERNAME,
  email: 'staff@example.test',
  first_name: 'Test Lead',
  is_staff: true,
}

// Status74dEnum with the labels the contract gives (status_display).
export const STATUS_DISPLAY = {
  PENDING: 'To pack',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
} as const
export type Status = keyof typeof STATUS_DISPLAY

// The backend's own rule (jagagery-backend staff/views.py ALLOWED_TRANSITIONS), so the
// fake server refuses what the real one refuses. Kept apart from src/transitions.ts on
// purpose: the tests check the console against the server, not against itself.
export const SERVER_TRANSITIONS: Record<Status, Status[]> = {
  PENDING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
}

// The reasons staff may give (Reason enum of StaffOrderCancel) and their labels.
export const MILL_REASONS: Record<string, string> = {
  CUSTOMER_ASKED: 'The customer asked for it',
  OUT_OF_STOCK: 'Not enough stock',
  CANNOT_DELIVER: 'We cannot deliver there',
  OTHER: 'Another reason',
}

// Money as the server sends it, worked out by hand (no client arithmetic, C-19):
// 180.00 a pack, 5% GST inside the price, 40.00 shipping.
const MONEY = {
  1: { line_total: '180.00', taxable_value: '171.43', tax_amount: '8.57', total: '220.00', reserved_kg: '0.50' },
  2: { line_total: '360.00', taxable_value: '342.86', tax_amount: '17.14', total: '400.00', reserved_kg: '1.00' },
  3: { line_total: '540.00', taxable_value: '514.29', tax_amount: '25.71', total: '580.00', reserved_kg: '1.50' },
} as const
type Quantity = keyof typeof MONEY

// OrderItemRead
function blockItem(id: number, quantity: Quantity) {
  return {
    id,
    variant: 31,
    variant_sku: 'BLK-500',
    product_name: 'Anakapalli block jaggery',
    form: 'BLOCK',
    pack_size_grams: 500,
    lot_code: 'LOT-2026-12-A',
    quantity,
    unit_price: '180.00',
    line_total: MONEY[quantity].line_total,
    tax_rate: '5.00',
    taxable_value: MONEY[quantity].taxable_value,
    tax_amount: MONEY[quantity].tax_amount,
  }
}

// StaffCancellation
export interface Cancellation {
  cancelled_by: string
  cancelled_by_display: string
  staff_name: string
  reason: string
  reason_display: string
  note: string
  cancelled_at: string
}

// StaffOrder
function order(id: number, status: Status, payment_method: string, quantity: Quantity) {
  const item = blockItem(id * 10, quantity)
  return {
    id,
    code: `JAG-${id}`,
    status,
    status_display: STATUS_DISPLAY[status],
    payment_method,
    ship_name: `Test Customer ${id}`,
    ship_phone: '9000000000',
    ship_line: '1 Test Street',
    ship_city: 'Visakhapatnam',
    ship_pincode: '530001',
    ship_state: 'Andhra Pradesh',
    subtotal: item.line_total,
    discount: '0.00',
    shipping: '40.00',
    tax: item.tax_amount,
    total: MONEY[quantity].total,
    coupon_code: '',
    reserved_kg: MONEY[quantity].reserved_kg,
    items: [item],
    created_at: `2026-12-1${id % 10}T09:30:00+05:30`,
    cancellation: null as Cancellation | null,
    refund_state: status === 'CANCELLED' ? 'NOTHING_TO_REFUND' : null as string | null,
    refund_state_display: status === 'CANCELLED' ? 'Nothing to refund' : '',
    refund_due: '0.00',
  }
}

// StaffPayment of an order: cash is not paid yet, everything else was paid online.
export function paymentOf(order: OrderRead) {
  const isCash = order.payment_method === 'COD'
  const reference = isCash ? '' : `pay_test_${order.id}`
  return {
    provider: isCash ? 'COD' : 'RAZORPAY',
    provider_display: isCash ? 'Cash on delivery' : 'Razorpay',
    status: isCash ? 'PENDING' : 'PAID',
    status_display: isCash ? 'Pending' : 'Paid',
    amount: order.total,
    handling_fee: '0.00',
    paid_at: isCash ? null : '2026-12-11T09:32:00+05:30',
    reference,
    attempts: isCash ? [] : [{
      reference, amount: order.total, status: 'CAPTURED', status_display: 'Captured',
      method: 'upi', error_code: '', created_at: '2026-12-11T09:31:00+05:30',
    }],
    refunds: [] as Refund[],
    refundable_amount: isCash ? '0.00' : order.total,
    is_extra_payment: false,
  }
}

// StaffRefund
export interface Refund {
  id: number
  amount: string
  status: string
  status_display: string
  reason: string
  razorpay_refund_id: string | null
  created_at: string
  request_key: string
  requested_by_name: string
}
export type OrderRead = ReturnType<typeof order>

export function makeOrders(): OrderRead[] {
  return [
    order(1001, 'PENDING', 'UPI', 2),
    order(1002, 'SHIPPED', 'COD', 1),
    order(1003, 'DELIVERED', 'CARD', 3),
    order(1004, 'CANCELLED', 'UPI', 1),
  ]
}

// StaffDashboard (with StaffDashboardOrdersToday, StaffDashboardOpenLot,
// StaffDashboardQueue and StaffDashboardAlert inside)
export const dashboard = {
  orders_today: { total: 4, paid: 3, cod: 1 },
  revenue_today: '1240.00',
  open_lot: {
    id: 21,
    code: 'LOT-2026-12-A',
    product_names: ['Anakapalli block jaggery', 'Jaggery powder'],
    pressed_kg: '500.00',
    remaining_kg: '320.00',
    percent_left: 64,
  },
  low_stock_skus: 1,
  near_expiry_lots: 0,
  unallocated_lots: 1,
  queue: [
    { id: 1001, code: 'JAG-1001', customer_name: 'Test Customer 1001', items: 2, items_summary: '2 × Block 500 g', value: '400.00', status: 'PENDING', status_display: 'To pack' },
    { id: 1002, code: 'JAG-1002', customer_name: 'Test Customer 1002', items: 1, items_summary: '1 × Block 500 g', value: '220.00', status: 'SHIPPED', status_display: 'Shipped' },
  ],
  alerts: [
    { kind: 'LOW_STOCK', message: 'Jaggery powder 250 g is low on stock.' },
    { kind: 'UNALLOCATED_LOT', message: 'LOT-2026-12-B has no packs allocated.', resource_id: 22 },
  ],
}

// CurrentLot
const currentLot = {
  id: 21,
  code: 'LOT-2026-12-A',
  pressed_on: '2026-12-01',
  best_before: '2027-06-01',
  pressed_kg: '500.00',
  remaining_kg: '320.00',
  purity_note: 'No added sulphur.',
  sulphur: 'Not detected',
  moisture_pct: '6.5',
  lab: 'Test Food Lab',
  mill: 'Test Mill, Anakapalli',
  farms: 'Test farms',
}

// Product (staff list) with ProductVariant inside
export const products = [
  {
    id: 11,
    name: 'Anakapalli block jaggery',
    jaggery_type: 'SUGARCANE',
    jaggery_type_display: 'Sugarcane',
    description: 'Pressed and set in blocks.',
    subtitle: 'Classic block',
    use_cases: ['Sweets'],
    nutrition: {},
    rating: '4.6',
    review_count: 12,
    is_published: true,
    is_available: true,
    gst_rate: '5.00',
    variants: [
      { id: 31, sku: 'BLK-500', form: 'BLOCK', form_display: 'Block', pack_size_grams: 500, price: '180.00', mrp: '200.00', is_sample: false, is_active: true, is_available: true, available_quantity: 40, current_lot: currentLot },
    ],
    current_lot: currentLot,
  },
  {
    id: 12,
    name: 'Jaggery powder',
    jaggery_type: 'SUGARCANE',
    jaggery_type_display: 'Sugarcane',
    description: 'Fine powder for everyday use.',
    subtitle: 'Everyday powder',
    use_cases: [],
    nutrition: {},
    rating: '0.0',
    review_count: 0,
    is_published: false,
    is_available: false,
    gst_rate: '5.00',
    variants: [
      { id: 32, sku: 'PWD-250', form: 'POWDER', form_display: 'Powder', pack_size_grams: 250, price: '95.00', mrp: '110.00', is_sample: false, is_active: true, is_available: false, available_quantity: 0, current_lot: null },
    ],
    current_lot: null,
  },
]

// StaffBatch
export const batches = [
  { id: 21, batch_code: 'LOT-2026-12-A', manufactured_on: '2026-12-01', expires_on: '2027-06-01', purity_note: 'No added sulphur.', pressed_kg: '500.00', remaining_kg: '320.00', status: 'OPEN', is_expired: false },
  { id: 22, batch_code: 'LOT-2026-12-B', manufactured_on: '2026-12-10', expires_on: '2027-06-10', purity_note: '', pressed_kg: '300.00', remaining_kg: '300.00', status: 'OPEN', is_expired: false },
]

// StaffInventory
export const inventory = [
  { id: 41, variant: 31, variant_label: 'Block 500 g', batch: 21, batch_code: 'LOT-2026-12-A', product_name: 'Anakapalli block jaggery', sku: 'BLK-500', form: 'BLOCK', pack_size_grams: 500, quantity: 40, allocated_kg: '20.000', is_sellable: true, updated_at: '2026-12-15T10:00:00+05:30' },
]
