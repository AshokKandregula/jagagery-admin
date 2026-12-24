import { type FormEvent, useState } from 'react'
import { fromPaise, toPaise } from '../orderFacts'
import { newRequestKey } from '../requestKey'
import { AuthError, refundOrder, RefusedError, type OrderPayment } from '../staffApi'

interface RefundFormProps {
  orderId: number
  payment: OrderPayment
  /** Whether sending everything back cancels the order. */
  cancelsOrder: boolean
  /** Read the order again; false, with the reason on the page, if it is not as shown here. */
  isUnchanged: () => Promise<boolean>
  /** Read the order again: the refund was made, or refused with this message. */
  onSettled: (refusal?: string) => Promise<unknown>
  onAuthLost: () => void
}

/** One refund as it was first sent: only this, unchanged, is safe to send again. */
interface Request {
  body: { request_key: string; reason: string; amount?: string }
  amount: string
  cancels: boolean
}

type Step = 'closed' | 'asking' | 'confirming' | 'unanswered'

/** Send money back: amount and reason, then a second look, then one request that can be repeated safely. */
export function RefundForm({ orderId, payment, cancelsOrder, isUnchanged, onSettled, onAuthLost }: RefundFormProps) {
  const [step, setStep] = useState<Step>('closed')
  const [isPart, setIsPart] = useState(false)
  const [typed, setTyped] = useState('')
  const [reason, setReason] = useState('')
  const [request, setRequest] = useState<Request | null>(null)
  const [busy, setBusy] = useState(false)
  const [noAnswer, setNoAnswer] = useState('')

  const most = toPaise(payment.refundable_amount) ?? 0
  const paise = isPart ? toPaise(typed) : most
  const isUnreadable = isPart && typed.trim() !== '' && paise === null
  const isTooMuch = paise !== null && paise > most
  const isReady = paise !== null && paise > 0 && !isTooMuch && reason.trim() !== ''

  async function goOn(event: FormEvent) {
    event.preventDefault()
    if (!isReady) return
    setBusy(true)
    if (await isUnchanged()) {
      const isAll = paise === most
      const amount = fromPaise(paise)
      setRequest({
        amount,
        cancels: isAll && cancelsOrder,
        body: {
          request_key: newRequestKey(), reason: reason.trim(),
          // Without an amount the server refuses once a colleague has sent the extra payment back.
          ...(payment.is_extra_payment && isAll ? {} : { amount }),
        },
      })
      setStep('confirming')
    }
    setBusy(false)
  }

  async function send({ body }: Request) {
    setBusy(true)
    setNoAnswer('')
    let refusal: string | undefined
    try {
      await refundOrder(orderId, body)
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      if (!(err instanceof RefusedError)) {
        // It may have gone through. Only the same request with the same key is safe now.
        setNoAnswer(err instanceof Error ? err.message : 'No answer.')
        setStep('unanswered')
        setBusy(false)
        return
      }
      refusal = err.message
    }
    setRequest(null)
    if (refusal === undefined) {
      setIsPart(false)
      setTyped('')
      setReason('')
    }
    setStep(refusal === undefined ? 'closed' : 'asking')
    setBusy(false)
    await onSettled(refusal)
  }

  if (step === 'closed') {
    return <button className="admin-button" type="button" onClick={() => setStep('asking')}>Refund…</button>
  }

  if (request) {
    return (
      <div className="order-form" role="group" aria-label="Confirm the refund">
        <strong>Send ₹{request.amount} back to the customer?</strong>
        {request.cancels && <p>The order is then cancelled and its packs go back to stock.</p>}
        {step === 'unanswered' && (
          <div className="error" role="alert">
            {noAnswer} It may have worked. Wait a minute, then send it again: it never refunds twice.
          </div>
        )}
        <div className="actions">
          <button className="admin-button" type="button" disabled={busy} onClick={() => void send(request)}>
            {busy ? 'Sending…' : step === 'unanswered' ? 'Send it again' : `Yes, send ₹${request.amount}`}
          </button>
          {step === 'confirming' && (
            <button
              className="admin-button secondary" type="button" disabled={busy}
              onClick={() => { setRequest(null); setStep('asking') }}
            >
              Back
            </button>
          )}
        </div>
      </div>
    )
  }
  return (
    <form
      className="order-form" aria-label="Refund"
      onSubmit={(event) => void goOn(event)}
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
          <input inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} aria-invalid={isTooMuch || isUnreadable} />
        </label>
      )}
      {isUnreadable && <div className="error" role="alert">Write an amount such as 100 or 99.50.</div>}
      {isTooMuch && <div className="error" role="alert">At most ₹{payment.refundable_amount} can go back.</div>}
      <label>
        Reason
        <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </label>
      <small className="muted">Only staff see the reason.</small>
      <div className="actions">
        <button className="admin-button" type="submit" disabled={busy || !isReady}>{busy ? 'Checking…' : 'Go on'}</button>
        <button className="admin-button secondary" type="button" onClick={() => setStep('closed')}>Close</button>
      </div>
    </form>
  )
}
