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

// OrderRead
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
  }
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

// StaffSales (with StaffSalesSummary, StaffSalesAmount, StaffSalesBar and StaffSalesStatus inside).
// Worked out by hand: 452.00 cash + 800.00 UPI + 580.00 card - 100.00 refunded = 1732.00.
export const sales = {
  group: 'day',
  current: { first_day: '2026-12-14', last_day: '2026-12-16', total_sales: '1732.00', orders: 4, average_order: '433.00', gst: '82.00', customers: 5, new_customers: 2 },
  previous: { first_day: '2026-12-07', last_day: '2026-12-09', total_sales: '1240.00', orders: 3, average_order: '413.33', gst: '59.05', customers: 3, new_customers: 3 },
  payment_types: [
    { type: 'CASH', orders: 1, amount: '452.00' },
    { type: 'UPI', orders: 2, amount: '800.00' },
    { type: 'CARD', orders: 1, amount: '580.00' },
    { type: 'NETBANKING', orders: 0, amount: '0.00' },
    { type: 'OTHER_ONLINE', orders: 0, amount: '0.00' },
  ],
  refunds: { orders: 1, amount: '100.00' },
  cash_to_collect: { orders: 2, amount: '690.00' },
  outside_sales: { paid: { orders: 1, amount: '220.00' }, given_back: { orders: 1, amount: '220.00' } },
  undated_cash: { orders: 1, amount: '245.00' },
  chart: [
    { first_day: '2026-12-14', last_day: '2026-12-14', orders: 2, amount: '980.00' },
    { first_day: '2026-12-15', last_day: '2026-12-15', orders: 0, amount: '0.00' },
    { first_day: '2026-12-16', last_day: '2026-12-16', orders: 2, amount: '752.00' },
  ],
  statuses: [
    { status: 'PENDING', status_display: 'To pack', orders: 2 },
    { status: 'PACKED', status_display: 'Packed', orders: 1 },
    { status: 'SHIPPED', status_display: 'Shipped', orders: 1 },
    { status: 'DELIVERED', status_display: 'Delivered', orders: 1 },
    { status: 'CANCELLED', status_display: 'Cancelled', orders: 1 },
  ],
}

// StaffSalesOrders
export const salesOrders = {
  count: 1,
  amount: '580.00',
  rows: [
    { order: 1003, code: 'JAG-1003', customer_name: 'Test Customer 1003', happened_at: '2026-12-16T09:30:00Z', kind: 'SALE', status: 'DELIVERED', status_display: 'Delivered', amount: '580.00' },
  ],
}

// StaffCustomerPage
export const customerPage = {
  count: 2,
  page: 1,
  page_size: 20,
  results: [
    { id: 51, name: 'Test Customer 1003', phone_last4: '0001', city: 'Visakhapatnam', joined_at: '2026-12-01T06:30:00Z', orders: 1, spent: '580.00', last_order_at: '2026-12-13T04:00:00Z' },
    { id: 52, name: '', phone_last4: '0002', city: '', joined_at: '2026-12-10T06:30:00Z', orders: 0, spent: '0.00', last_order_at: null },
  ],
}

const customerAddress = { name: 'Test Customer 1003', phone: '+919000000001', line: '1 Test Street, opposite the old mill gate', city: 'Visakhapatnam', pincode: '530001', state: 'Andhra Pradesh' }

// StaffCustomer
export const customer = {
  id: 51,
  name: 'Test Customer 1003',
  phone: '+919000000001',
  joined_at: '2026-12-01T06:30:00Z',
  consents: [
    { purpose: 'FULFILMENT', purpose_display: 'Order fulfilment', granted: true, answered_at: '2026-12-01T06:30:00Z' },
    { purpose: 'MARKETING', purpose_display: 'Marketing messages', granted: false, answered_at: '2026-12-01T06:30:00Z' },
  ],
  totals: { orders: 1, spent: '580.00', cancelled_orders: 0, refunded: '0.00' },
  saved_addresses: [],
  order_addresses: [customerAddress],
  orders: [
    { id: 1003, code: 'JAG-1003', created_at: '2026-12-13T04:00:00Z', amount: '580.00', payment_method_display: 'Card', payment_display: 'Paid', status: 'DELIVERED', status_display: 'Delivered' },
  ],
}
