import { type FormEvent, useState } from 'react'
import { fromPaise, toPaise } from '../orderFacts'
import { newRequestKey } from '../requestKey'
import { AuthError, refundOrder, RefusedError, type OrderPayment } from '../staffApi'

interface RefundFormProps {
  orderId: number
  payment: OrderPayment
  /** Whether sending everything back cancels the order. */
  cancelsOrder: boolean
  /** Read the order again: the refund was made or refused. */
  onSettled: () => Promise<void>
  onAuthLost: () => void
}

type Step = 'closed' | 'asking' | 'confirming' | 'unanswered'

/** Send money back: amount and reason, then a second look, then one request that can be repeated safely. */
export function RefundForm({ orderId, payment, cancelsOrder, onSettled, onAuthLost }: RefundFormProps) {
  const [step, setStep] = useState<Step>('closed')
  const [isPart, setIsPart] = useState(false)
  const [typed, setTyped] = useState('')
  const [reason, setReason] = useState('')
  const [requestKey, setRequestKey] = useState(newRequestKey)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const most = toPaise(payment.refundable_amount) ?? 0
  const paise = isPart ? toPaise(typed) : most
  const isAll = paise === most
  const isTooMuch = paise !== null && paise > most
  const isReady = paise !== null && paise > 0 && !isTooMuch && reason.trim() !== ''

  async function send() {
    if (paise === null) return
    setBusy(true)
    setError('')
    try {
      await refundOrder(orderId, {
        request_key: requestKey, reason: reason.trim(),
        // Without an amount the server refuses once a colleague has sent the extra payment back.
        ...(payment.is_extra_payment && isAll ? {} : { amount: fromPaise(paise) }),
      })
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setBusy(false)
      if (!(err instanceof RefusedError)) {
        // It may have gone through. Only the same request with the same key is safe now.
        setStep('unanswered')
        return setError(err instanceof Error ? err.message : 'No answer.')
      }
      setError(err.message)
      setStep('asking')
      setRequestKey(newRequestKey())
      return onSettled()
    }
    setBusy(false)
    setStep('closed')
    setIsPart(false)
    setTyped('')
    setReason('')
    setRequestKey(newRequestKey())
    await onSettled()
  }

  if (step === 'closed') {
    return <button className="admin-button" type="button" onClick={() => setStep('asking')}>Refund…</button>
  }

  const amount = paise === null ? '' : fromPaise(paise)
  if (step === 'confirming' || step === 'unanswered') {
    return (
      <div className="order-form" role="group" aria-label="Confirm the refund">
        <strong>Send ₹{amount} back to the customer?</strong>
        {isAll && cancelsOrder && <p>The order is then cancelled and its packs go back to stock.</p>}
        {step === 'unanswered' && (
          <div className="error" role="alert">
            {error} It may have worked. Wait a minute, then send it again: it never refunds twice.
          </div>
        )}
        <div className="actions">
          <button className="admin-button" type="button" disabled={busy} onClick={() => void send()}>
            {busy ? 'Sending…' : step === 'unanswered' ? 'Send it again' : `Yes, send ₹${amount}`}
          </button>
          {step === 'confirming' && (
            <button className="admin-button secondary" type="button" disabled={busy} onClick={() => setStep('asking')}>Back</button>
          )}
        </div>
      </div>
    )
  }
  return (
    <form
      className="order-form" aria-label="Refund"
      onSubmit={(event: FormEvent) => { event.preventDefault(); if (isReady) { setError(''); setStep('confirming') } }}
    >
      <h3>Refund</h3>
      {payment.is_extra_payment && (
        <p>This order was paid twice. The extra payment goes back first, and the order stays.</p>
      )}
      <label className="refund-choice">
        <input type="radio" name="refund-size" checked={!isPart} onChange={() => setIsPart(false)} />
        Everything that is left · ₹{payment.refundable_amount}
      </label>
      <label className="refund-choice">
        <input type="radio" name="refund-size" checked={isPart} onChange={() => setIsPart(true)} />
        A part
      </label>
      {isPart && (
        <label>
          Amount in rupees
          <input inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} aria-invalid={isTooMuch} />
        </label>
      )}
      {isTooMuch && <div className="error" role="alert">At most ₹{payment.refundable_amount} can go back.</div>}
      <label>
        Reason
        <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </label>
      <small className="muted">Only staff see the reason.</small>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="actions">
        <button className="admin-button" type="submit" disabled={!isReady}>Go on</button>
        <button className="admin-button secondary" type="button" onClick={() => setStep('closed')}>Close</button>
      </div>
    </form>
  )
}
