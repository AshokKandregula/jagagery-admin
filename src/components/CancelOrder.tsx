import { type FormEvent, useState } from 'react'
import { AuthError, cancelOrder, type MillCancelReason, type Order } from '../staffApi'

const REASONS: { code: MillCancelReason; label: string }[] = [
  { code: 'CUSTOMER_ASKED', label: 'The customer asked for it' },
  { code: 'OUT_OF_STOCK', label: 'Not enough stock' },
  { code: 'CANNOT_DELIVER', label: 'We cannot deliver there' },
  { code: 'OTHER', label: 'Another reason' },
]

interface CancelOrderProps {
  orderId: number
  startsOpen: boolean
  onCancelled: (order: Order) => void
  /** Show why it failed and read the order again: it may be shipped, or cancelled after all. */
  onFailed: (message: string) => Promise<void>
  onAuthLost: () => void
}

/** Cancel an order until it is shipped: a reason first, then the button that does it. */
export function CancelOrder({ orderId, startsOpen, onCancelled, onFailed, onAuthLost }: CancelOrderProps) {
  const [isOpen, setIsOpen] = useState(startsOpen)
  const [reason, setReason] = useState<MillCancelReason | ''>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const needsNote = reason === 'OTHER'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!reason) return
    setBusy(true)
    try {
      onCancelled(await cancelOrder(orderId, reason, note.trim()))
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      await onFailed(err instanceof Error ? err.message : 'Could not cancel the order.')
      setBusy(false)
    }
  }

  return (
    <section className="panel order-panel" aria-label="Cancel this order">
      <h2>Cancel this order</h2>
      <p>The packs go back to their lots. An online payment goes back to the customer in full, by itself.</p>
      {!isOpen ? (
        <button className="admin-button danger" type="button" onClick={() => setIsOpen(true)}>Cancel order…</button>
      ) : (
        <form className="order-form" onSubmit={(event) => void submit(event)}>
          <label>
            Reason
            <select autoFocus required value={reason} onChange={(e) => setReason(REASONS.find(({ code }) => code === e.target.value)?.code ?? '')}>
              <option value="">Choose a reason</option>
              {REASONS.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <label>
            {needsNote ? 'Note' : 'Note (if needed)'}
            <input value={note} maxLength={200} required={needsNote} onChange={(e) => setNote(e.target.value)} />
          </label>
          <small className="muted">Only staff see the reason and the note.</small>
          <div className="actions">
            <button className="admin-button danger" type="submit" disabled={busy || !reason || (needsNote && !note.trim())}>
              {busy ? 'Cancelling…' : 'Yes, cancel the order'}
            </button>
            <button className="admin-button secondary" type="button" disabled={busy} onClick={() => setIsOpen(false)}>
              Keep the order
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
