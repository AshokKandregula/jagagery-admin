import { useCallback } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CancelOrder } from '../components/CancelOrder'
import { CancelledOrder } from '../components/CancelledOrder'
import { OrderPaymentPanel } from '../components/OrderPaymentPanel'
import { RefundDue } from '../components/RefundDue'
import { fetchOrder } from '../staffApi'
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

      {loading || !order ? (
        <div className="panel"><div className="loading">Loading order…</div></div>
      ) : (
        <>
          {order.status === 'CANCELLED' && <CancelledOrder order={order} />}
          <RefundDue order={order} onChanged={setData} onAuthLost={onAuthLost} />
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

          <OrderPaymentPanel order={order} onChanged={setData} onAuthLost={onAuthLost} />

          {nextStatuses(order.status).includes('CANCELLED') && (
            <CancelOrder
              orderId={order.id} startsOpen={query.has('cancel')}
              onCancelled={setData} onAuthLost={onAuthLost}
            />
          )}
        </>
      )}
    </>
  )
}
