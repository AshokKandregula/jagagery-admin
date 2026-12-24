import type { PaymentType, SalesGroup, SalesPeriod, SalesQuery, SalesSet } from './staffApi'

// Words, dates and bar lengths of the sales page. The server adds up every amount.

export const PERIODS: { period: SalesPeriod; label: string }[] = [
  { period: 'today', label: 'Today' },
  { period: 'week', label: 'This week' },
  { period: 'month', label: 'This month' },
  { period: 'custom', label: 'Chosen dates' },
]

const GROUPS: SalesGroup[] = ['day', 'week', 'month']

const PAYMENT_TYPE_TITLE: Record<PaymentType, string> = {
  CASH: 'Cash collected',
  UPI: 'UPI',
  CARD: 'Card',
  NETBANKING: 'Net banking',
  OTHER_ONLINE: 'Other online',
}

export const SET_TITLE: Record<SalesSet, string> = {
  TOTAL: 'Total sales',
  ORDERS: 'Orders',
  ...PAYMENT_TYPE_TITLE,
  REFUNDS: 'Refunds',
  CASH_TO_COLLECT: 'Cash still to collect',
  CASH_UNDATED: 'Cash without a delivery date',
  OUTSIDE_PAID: 'Paid for orders cancelled later, or paid twice',
  OUTSIDE_GIVEN_BACK: 'Given back',
  CUSTOMERS: 'Customers',
  NEW_CUSTOMERS: 'New customers',
  PENDING: 'To pack',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}

/** '1234567.05' as '₹12,34,567.05'. Only the text changes, never the amount. */
export function formatRupees(amount: string): string {
  const sign = amount.startsWith('-') ? '−' : ''
  const [rupees, paise = '00'] = amount.replace('-', '').split('.')
  const grouped = rupees.replace(/\B(?=(\d\d)*\d{3}$)/g, ',')
  return `${sign}₹${grouped}.${paise}`
}

const toPaise = (amount: string): number => parseInt(amount.replace('.', ''), 10)

/** How long each bar is, in whole percent of the longest one. */
export function barWidths(amounts: string[]): number[] {
  const paise = amounts.map((amount) => Math.max(toPaise(amount), 0))
  const longest = Math.max(...paise, 1)
  return paise.map((value) => Math.round((value * 100) / longest))
}

function formatDay(day: string, parts: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { ...parts, timeZone: 'UTC' })
}

export function barLabel(bar: { first_day: string; last_day: string }, group: SalesGroup): string {
  if (group === 'month') return formatDay(bar.first_day, { month: 'short', year: 'numeric' })
  const first = formatDay(bar.first_day, { day: 'numeric', month: 'short' })
  if (bar.first_day === bar.last_day) return first
  return `${first} to ${formatDay(bar.last_day, { day: 'numeric', month: 'short' })}`
}

export function dayRange(first: string, last: string): string {
  const parts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
  return first === last ? formatDay(first, parts) : `${formatDay(first, parts)} to ${formatDay(last, parts)}`
}

export function isSalesSet(value: string | null): value is SalesSet {
  return value !== null && Object.keys(SET_TITLE).includes(value)
}

export function groupOf(value: string | null): SalesGroup | undefined {
  return GROUPS.find((group) => group === value)
}

/** The period in the address, or null while a chosen date is missing. */
export function salesQueryOf(params: URLSearchParams): SalesQuery | null {
  const period = PERIODS.find((item) => item.period === params.get('period'))?.period ?? 'today'
  const group = groupOf(params.get('group'))
  const query: SalesQuery = group ? { period, group } : { period }
  if (period !== 'custom') return query
  const first = params.get('first')
  const last = params.get('last')
  return first && last ? { ...query, first_day: first, last_day: last } : null
}
