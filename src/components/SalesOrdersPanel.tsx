import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { formatRupees } from '../sales'
import type { SalesOrders } from '../staffApi'

interface SalesOrdersPanelProps {
  title: string
  days: string
  orders: SalesOrders | null
  loading: boolean
  error: string
  onRetry: () => void
  onClose: () => void
}

function countLine(orders: SalesOrders): string {
  const count = `${orders.count} ${orders.count === 1 ? 'row' : 'rows'}, ${formatRupees(orders.amount)}`
  const shown = orders.rows.length
  if (shown === orders.count) return count
  return `${count}. The newest ${shown} ${shown === 1 ? 'is' : 'are'} shown.`
}

/** The orders behind one number of the sales page. */
export function SalesOrdersPanel({ title, days, orders, loading, error, onRetry, onClose }: SalesOrdersPanelProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  // The panel opens away from the number that was pressed: take the reader there.
  useEffect(() => {
    heading.current?.focus()
  }, [title, days])

  return (
    <section className="admin-panel sales-orders" aria-label={`Orders behind: ${title}`}>
      <div className="panel-head">
        <div>
          <span className="admin-eyebrow">{days}</span>
          <h2 ref={heading} tabIndex={-1}>{title}</h2>
        </div>
        <button className="admin-button secondary" onClick={onClose}>Close</button>
      </div>
      {loading && <p className="loading" role="status">Loading the orders…</p>}
      {!loading && error && (
        <div className="admin-state error" role="alert">
          <p>{error}</p>
          <button className="admin-button secondary" onClick={onRetry}>Try again</button>
        </div>
      )}
      {!loading && !error && orders && orders.count === 0 && (
        <p className="admin-empty">No orders behind this number.</p>
      )}
      {!loading && !error && orders && orders.count > 0 && (
        <>
          <p>{countLine(orders)}</p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Order</th><th>Customer</th><th>When</th><th>Status</th><th>Amount</th></tr>
              </thead>
              <tbody>
                {orders.rows.map((row) => (
                  <tr key={`${row.kind}-${row.order}-${row.happened_at}`}>
                    <td><Link to={`/orders/${row.order}`}>{row.code}</Link></td>
                    <td>{row.customer_name}</td>
                    <td>{new Date(row.happened_at).toLocaleString('en-IN', {
                      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
                    })}</td>
                    <td>
                      <span className={`badge status-${row.status}`}>{row.status_display}</span>
                      {row.kind === 'REFUND' && ' Refund'}
                    </td>
                    <td>{formatRupees(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
