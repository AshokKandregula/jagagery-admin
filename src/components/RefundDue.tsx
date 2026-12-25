import { useState } from 'react'
import { isAboveZero } from '../orderFacts'
import { AuthError, retryRefund, type Order } from '../staffApi'

interface RefundDueProps {
  order: Order
  onChanged: (order: Order) => void
  onAuthLost: () => void
}

/** Money that has to go back to the customer and did not yet, with the way to try again. */
export function RefundDue({ order, onChanged, onAuthLost }: RefundDueProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function tryAgain() {
    setBusy(true)
    setError('')
    try {
      const answer = await retryRefund(order.id)
      if (isAboveZero(answer.refund_due)) setError('Razorpay has not taken the refund on yet.')
      onChanged(answer)
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setError(err instanceof Error ? err.message : 'Could not try the refund again.')
    }
    setBusy(false)
  }

  if (!isAboveZero(order.refund_due)) return null
  return (
    <section className="panel order-form" aria-label="Refund to do">
      <div className="error" role="alert">₹{order.refund_due} has not gone back to the customer yet.</div>
      <button className="admin-button" type="button" disabled={busy} onClick={() => void tryAgain()}>
        {busy ? 'Asking Razorpay…' : 'Try the refund again'}
      </button>
      <p className="muted">It never sends more than is still owed. After a try, wait a minute before the next one.</p>
      {error && <div className="error" role="alert">{error}</div>}
    </section>
  )
}
