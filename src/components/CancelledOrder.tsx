import { formatMoment } from '../orderFacts'
import type { Order } from '../staffApi'

/** Who cancelled the order, when and why, and where its money is. */
export function CancelledOrder({ order }: { order: Order }) {
  const { cancellation } = order
  return (
    <section className="panel" aria-label="Cancelled">
      <h2>Cancelled</h2>
      <dl className="order-facts">
        {cancellation ? (
          <>
            <div>
              <dt>By</dt>
              <dd>{cancellation.cancelled_by_display}{cancellation.staff_name && ` (${cancellation.staff_name})`}</dd>
            </div>
            <div><dt>On</dt><dd>{formatMoment(cancellation.cancelled_at)}</dd></div>
            <div><dt>Reason</dt><dd>{cancellation.reason_display}</dd></div>
            {cancellation.note && <div><dt>Note</dt><dd>{cancellation.note}</dd></div>}
          </>
        ) : (
          <div><dt>By</dt><dd>Not recorded: cancelled before the console kept this.</dd></div>
        )}
        {order.refund_state_display && <div><dt>Refund</dt><dd>{order.refund_state_display}</dd></div>}
      </dl>
    </section>
  )
}
