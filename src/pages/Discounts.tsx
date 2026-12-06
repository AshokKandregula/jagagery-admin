import { type FormEvent, useState } from 'react'
import {
  createCoupon,
  deleteCoupon,
  fetchCoupons,
  setCouponActive,
  setCouponPublic,
  type Coupon,
} from '../staffApi'
import { useResource } from '../useResource'

// Discount codes (design: HARVEST10). List, create a percentage coupon, toggle active,
// show or hide on the storefront, and delete. After a write we simply reload the list — simplest correct approach.
export function Discounts({ onAuthLost }: { onAuthLost: () => void }) {
  const { data, loading, error, reload, setError } = useResource(fetchCoupons, onAuthLost)
  const [code, setCode] = useState('')
  const [percent, setPercent] = useState('')
  const [busy, setBusy] = useState(false)

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await createCoupon({
        code: code.toUpperCase(),
        percent_off: percent ? Number(percent) : null,
        is_active: true,
      })
      setCode('')
      setPercent('')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the coupon.')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(c: Coupon) {
    setError('')
    try {
      await setCouponActive(c.id, !c.is_active)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the coupon.')
    }
  }

  // Advertise the code to shoppers (or stop). It does not change whether the
  // code works at checkout — that is the Enable/Disable switch.
  async function togglePublic(c: Coupon) {
    setError('')
    try {
      await setCouponPublic(c.id, !c.is_public)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the coupon.')
    }
  }

  async function remove(c: Coupon) {
    setError('')
    try {
      await deleteCoupon(c.id)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the coupon.')
    }
  }

  const coupons = data ?? []
  return (
    <>
      <div className="head">
        <div><h1>Discounts</h1><div className="sub">Coupon codes for checkout</div></div>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      <form className="panel inline-form" onSubmit={add}>
        <input placeholder="CODE" aria-label="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} />
        <input placeholder="% off" aria-label="Percent off" type="number" min="1" max="100" value={percent} onChange={(e) => setPercent(e.target.value)} />
        <button type="submit" className="action" disabled={busy || !code}>Add coupon</button>
      </form>

      <div className="panel">
        {loading ? (
          <div className="loading">Loading coupons…</div>
        ) : coupons.length === 0 ? (
          <div className="loading">No coupons yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Code</th><th>Off</th><th>Min subtotal</th><th>State</th><th>Storefront</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td>{c.code}</td>
                  <td>{c.percent_off ? `${c.percent_off}%` : c.amount_off ? `₹${c.amount_off}` : '—'}</td>
                  <td>₹{c.min_subtotal}</td>
                  <td>
                    <span className={`badge status-${c.is_active ? 'DELIVERED' : 'CANCELLED'}`}>
                      {c.is_active ? 'ACTIVE' : 'OFF'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge status-${c.is_public ? 'DELIVERED' : 'CANCELLED'}`}>
                      {c.is_public ? 'SHOWN' : 'HIDDEN'}
                    </span>
                  </td>
                  <td>
                    <div className="actions">
                      <button className="action" onClick={() => void toggle(c)}>
                        {c.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        className="action"
                        aria-label={c.is_public ? `Hide ${c.code} from storefront` : `Show ${c.code} on storefront`}
                        onClick={() => void togglePublic(c)}
                      >
                        {c.is_public ? 'Hide' : 'Show'}
                      </button>
                      <button className="action" onClick={() => void remove(c)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
