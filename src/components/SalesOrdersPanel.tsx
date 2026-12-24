import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { formatMoment, formatRupees } from '../format'
import { countLine, SET_TITLE } from '../sales'
import type { SalesOrders, SalesSet } from '../staffApi'

interface SalesOrdersPanelProps {
  set: SalesSet
  days: string
  orders: SalesOrders | null
  loading: boolean
  error: string
  onRetry: () => void
  onClose: () => void
}

/** The orders behind one number of the sales page. */
export function SalesOrdersPanel({ set, days, orders, loading, error, onRetry, onClose }: SalesOrdersPanelProps) {
  const title = SET_TITLE[set]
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
          <p>{countLine(set, orders.count, orders.rows.length, orders.amount)}</p>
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
                    <td>{formatMoment(row.happened_at)}</td>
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
