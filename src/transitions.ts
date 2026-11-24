// The order status state-machine, mirrored from the backend
// (staff/views.py StaffOrderViewSet.ALLOWED_TRANSITIONS). Keeping a copy here lets the
// UI only OFFER legal moves; the backend still enforces them, so the two can never drift
// into an unsafe state — the frontend copy is a convenience, not the source of truth.

export const STATUSES = ['PENDING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const
export type OrderStatus = (typeof STATUSES)[number]

// Human labels (match the design's queue wording, e.g. "To pack").
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'To pack',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}

const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
}

/** The statuses an order in `current` may legally move to (empty for terminal states). */
export function nextStatuses(current: OrderStatus): OrderStatus[] {
  return ALLOWED[current]
}
