import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CancelOrder } from '../components/CancelOrder'
import { CancelledOrder } from '../components/CancelledOrder'
import { OrderPaymentPanel } from '../components/OrderPaymentPanel'
import { RefundDue } from '../components/RefundDue'
import { AuthError, fetchOrder, type Order } from '../staffApi'
import { nextStatuses } from '../transitions'
import { useResource } from '../useResource'

// Full detail for one order: shipping snapshot, line items, and money breakdown.
// Reached from the Orders queue (each order code links here).
export function OrderDetail({ onAuthLost }: { onAuthLost: () => void }) {
  const { id } = useParams()
  const [query] = useSearchParams()
  // Stable loader bound to this order id (useResource requires a stable function).
  const loader = useCallback(() => fetchOrder(Number(id)), [id])
  const { data: order, loading, error, setData } = useResource(loader, onAuthLost)

  // Why the last change of this order did not work. It outlives the form that asked for it.
  const [changeError, setChangeError] = useState('')

  /** Read the order again, so that the page shows what the server now says. */
  async function readAgain(message = ''): Promise<Order | null> {
    setChangeError(message)
    try {
      const fresh = await fetchOrder(Number(id))
      setData(fresh)
      return fresh
    } catch (err) {
      if (err instanceof AuthError) onAuthLost()
      else setChangeError(`${message} The order could not be read again. Reload this page before you do anything else.`.trim())
      return null
    }
  }

  async function cancelFailed(message: string) {
    const fresh = await readAgain(message)
    if (fresh?.status === 'CANCELLED') setChangeError('')   // done: only its answer was lost
  }

  /** The server's own answer to a change that worked: an older failure is no news any more. */
  function changed(fresh: Order) {
    setChangeError('')
    setData(fresh)
  }

  return (
    <>
      <div className="head">
        <div>
          <h1>{order ? order.code : 'Order'}</h1>
          <div className="sub"><Link to="/orders">← Back to orders</Link></div>
        </div>
        {order && <span className={`badge status-${order.status}`}>{order.status_display}</span>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      {changeError && <div className="error" role="alert">{changeError}</div>}

      {loading || !order ? (
        <div className="panel"><div className="loading">Loading order…</div></div>
      ) : (
        <>
          {order.status === 'CANCELLED' && <CancelledOrder order={order} />}
          <RefundDue order={order} onChanged={changed} onAuthLost={onAuthLost} />
          <div className="panel">
            <h2>Ship to</h2>
            <p className="ship">
              {order.ship_name}<br />
              {order.ship_city}, {order.ship_state}<br />
              {order.payment_method}
            </p>
          </div>

          <div className="panel">
            <h2>Items</h2>
            <table>
              <thead>
                <tr><th>Product</th><th>SKU</th><th>Qty</th><th>Unit</th><th>Line</th></tr>
              </thead>
              <tbody>
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.product_name}</td>
                    <td>{it.variant_sku ?? '—'}</td>
                    <td>{it.quantity}</td>
                    <td>₹{it.unit_price}</td>
                    <td>₹{it.line_total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="totals">
              <div><span>Subtotal</span><span>₹{order.subtotal}</span></div>
              <div><span>Discount</span><span>−₹{order.discount}</span></div>
              <div><span>Shipping</span><span>₹{order.shipping}</span></div>
              <div><span>GST</span><span>₹{order.tax ?? '0.00'}</span></div>
              <div className="grand"><span>Total</span><span>₹{order.total}</span></div>
            </div>
          </div>

          <OrderPaymentPanel order={order} readAgain={readAgain} onAuthLost={onAuthLost} />

          {nextStatuses(order.status).includes('CANCELLED') && (
            <CancelOrder
              orderId={order.id} startsOpen={query.has('cancel')}
              onCancelled={changed}
              onFailed={cancelFailed} onAuthLost={onAuthLost}
            />
          )}
        </>
      )}
    </>
  )
}
