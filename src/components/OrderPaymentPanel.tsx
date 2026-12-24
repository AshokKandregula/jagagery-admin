import { useState } from 'react'
import { formatMoment, isAboveZero } from '../orderFacts'
import { AuthError, refundOrder, type Order, type OrderRefund } from '../staffApi'
import { nextStatuses } from '../transitions'
import { RefundForm } from './RefundForm'

interface OrderPaymentPanelProps {
  order: Order
  /** Read the order again and show `message`, if there is one, above it. */
  readAgain: (message?: string) => Promise<Order | null>
  onAuthLost: () => void
}

/** How the order is paid, every attempt and refund, and the way to send money back. */
export function OrderPaymentPanel({ order, readAgain, onAuthLost }: OrderPaymentPanelProps) {
  const [busy, setBusy] = useState(false)
  const { payment } = order
  if (payment === undefined) return null   // an older API does not send it

  /** Whether the order is still as this page shows it: a colleague may have refunded it meanwhile. */
  async function isUnchanged(): Promise<boolean> {
    const fresh = await readAgain()
    if (!fresh) return false
    const isSame = JSON.stringify([fresh.status, fresh.payment]) === JSON.stringify([order.status, order.payment])
    if (!isSame) await readAgain('This order changed a moment ago. Look at its payment and refunds before you go on.')
    return isSame
  }

  async function sendAgain(refund: OrderRefund) {
    setBusy(true)
    let message = ''
    try {
      await refundOrder(order.id, { request_key: refund.request_key })
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      message = err instanceof Error ? err.message : 'Could not send the refund again.'
    }
    await readAgain(message)
    setBusy(false)
  }

  if (payment === null) {
    return <section className="panel order-panel" aria-label="Payment"><h2>Payment</h2><p>No payment was started for this order.</p></section>
  }
  const isCash = payment.provider === 'COD'
  // Money of a cancelled or switched order goes back in full from its own panel.
  const canRefund = isAboveZero(payment.refundable_amount)
    && order.status !== 'CANCELLED' && !isAboveZero(order.refund_due)
  return (
    <section className="panel order-panel" aria-label="Payment">
      <h2>Payment</h2>
      <dl className="order-facts">
        <div><dt>Paid with</dt><dd>{payment.provider_display}</dd></div>
        <div><dt>Status</dt><dd>{payment.status_display}</dd></div>
        <div><dt>Amount</dt><dd>₹{payment.amount}</dd></div>
        {isAboveZero(payment.handling_fee) && <div><dt>Of that, cash fee</dt><dd>₹{payment.handling_fee}</dd></div>}
        {payment.paid_at && <div><dt>Paid on</dt><dd>{formatMoment(payment.paid_at)}</dd></div>}
        {payment.reference && <div><dt>Reference</dt><dd>{payment.reference}</dd></div>}
      </dl>
      {payment.attempts.length > 0 && (
        <>
          <h3>Attempts to pay</h3>
          <div className="table-scroll">
            <table>
              <thead><tr><th>When</th><th>Amount</th><th>How</th><th>Result</th><th>Reference</th></tr></thead>
              <tbody>
                {payment.attempts.map((attempt) => (
                  <tr key={attempt.reference}>
                    <td>{formatMoment(attempt.created_at)}</td>
                    <td>₹{attempt.amount}</td>
                    <td>{attempt.method || '—'}</td>
                    <td>{attempt.status_display}{attempt.error_code && ` (${attempt.error_code})`}</td>
                    <td>{attempt.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {payment.refunds.length > 0 && (
        <>
          <h3>Refunds</h3>
          <div className="table-scroll">
            <table>
              <thead><tr><th>When</th><th>Amount</th><th>State</th><th>Reason</th><th>Asked by</th></tr></thead>
              <tbody>
                {payment.refunds.map((refund) => (
                  <tr key={refund.id}>
                    <td>{formatMoment(refund.created_at)}</td>
                    <td>₹{refund.amount}</td>
                    <td>
                      {refund.status === 'REQUESTED' ? 'No answer from Razorpay yet' : refund.status_display}
                      {refund.status === 'REQUESTED' && (
                        <button className="action" type="button" disabled={busy} onClick={() => void sendAgain(refund)}>
                          Send again
                        </button>
                      )}
                    </td>
                    <td>{refund.reason || '—'}</td>
                    <td>{refund.requested_by_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {isCash && payment.attempts.length === 0 && (
        <p className="muted">Paid in cash on delivery: nothing can be refunded here.</p>
      )}
      {canRefund && (
        <RefundForm
          orderId={order.id} payment={payment}
          cancelsOrder={!payment.is_extra_payment && nextStatuses(order.status).includes('CANCELLED')}
          isUnchanged={isUnchanged} onSettled={readAgain} onAuthLost={onAuthLost}
        />
      )}
    </section>
  )
}
