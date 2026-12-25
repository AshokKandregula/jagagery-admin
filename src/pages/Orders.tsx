import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthError, fetchOrders, updateOrderStatus, type Order } from '../staffApi'
import { nextStatuses, STATUS_LABEL, type OrderStatus } from '../transitions'

// The mill order queue (design 3k "built for the mill, task-first"). Lists EVERY
// customer's order from /api/staff/orders/ and lets staff advance each one through the
// pack -> ship -> deliver states. We only render buttons for LEGAL next states; the
// backend enforces the same rule, so an illegal move is impossible from here.
export function Orders({ onAuthLost }: { onAuthLost: () => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    void load()
  }, [])

  async function load() {
    setLoading(true)
    setLoadFailed(false)
    setError('')
    try {
      setOrders(await fetchOrders())
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setLoadFailed(true)
      setError(err instanceof Error ? err.message : 'Could not load orders.')
    } finally {
      setLoading(false)
    }
  }

  async function advance(order: Order, status: OrderStatus) {
    // Cancelling needs a reason and a second look: the order's page asks for both.
    if (status === 'CANCELLED') return navigate(`/orders/${order.id}?cancel`)
    setBusyId(order.id)
    setError('')
    try {
      const updated = await updateOrderStatus(order.id, status)
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setError(err instanceof Error ? err.message : 'Could not update the order.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <div className="head">
        <div>
          <h1>Orders</h1>
          <div className="sub">Every order, newest first · advance each through the mill</div>
        </div>
        <button className="badge" style={{ cursor: 'pointer' }} onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      {!loadFailed && (
        <div className="panel">
          {loading ? (
            <div className="loading">Loading orders…</div>
          ) : orders.length === 0 ? (
            <div className="loading">No orders yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Order</th><th>Customer</th><th>Items</th><th>Total</th>
                  <th>Placed</th><th>Status</th><th>Advance</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const moves = nextStatuses(o.status)
                  return (
                    <tr key={o.id}>
                      <td><Link to={`/orders/${o.id}`}>{o.code}</Link></td>
                      <td>{o.ship_name}<div className="muted">{o.ship_city}, {o.ship_state}</div></td>
                      <td>{o.items.reduce((n, it) => n + it.quantity, 0)}</td>
                      <td>₹{o.total}</td>
                      <td>{new Date(o.created_at).toLocaleDateString()}</td>
                      <td><span className={`badge status-${o.status}`}>{o.status_display}</span></td>
                      <td>
                        {moves.length === 0 ? (
                          <span className="muted">—</span>
                        ) : (
                          <div className="actions">
                            {moves.map((s) => (
                              <button
                                key={s}
                                className="action"
                                disabled={busyId === o.id}
                                onClick={() => void advance(o, s)}
                              >
                                {STATUS_LABEL[s]}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  )
}
