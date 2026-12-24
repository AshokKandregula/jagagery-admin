import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AddressList } from '../components/AddressList'
import { formatDate, formatRupees } from '../format'
import { fetchCustomer } from '../staffApi'
import { useResource } from '../useResource'

export function CustomerDetail({ onAuthLost }: { onAuthLost: () => void }) {
  const { id } = useParams()
  const load = useCallback(() => fetchCustomer(Number(id)), [id])
  const { data: customer, loading, error, reload } = useResource(load, onAuthLost)

  if (loading) return <p className="admin-state" role="status">Opening the customer…</p>
  if (error || !customer) {
    return (
      <>
        <Link to="/customers" className="back-link">← Customers</Link>
        <div className="admin-state error" role="alert">
          <p>This customer could not be opened. {error}</p>
          <button className="admin-button secondary" onClick={() => void reload()}>Try again</button>
        </div>
      </>
    )
  }
  const { totals } = customer
  return (
    <>
      <div className="admin-head">
        <div>
          <Link to="/customers" className="back-link">← Customers</Link>
          <span className="admin-eyebrow">Customer</span>
          <h1>{customer.name || 'No name yet'}</h1>
        </div>
      </div>
      <section className="admin-kpis" aria-label="Totals">
        <article><span>Orders</span><strong>{totals.orders}</strong></article>
        <article><span>Spent</span><strong>{formatRupees(totals.spent)}</strong><small>Paid, minus refunds</small></article>
        <article><span>Cancelled orders</span><strong>{totals.cancelled_orders}</strong></article>
        <article><span>Refunds</span><strong>{formatRupees(totals.refunded)}</strong></article>
      </section>
      <div className="customer-facts">
        <section className="admin-panel" aria-label="Profile">
          <h2>Profile</h2>
          <dl>
            <div><dt>Phone</dt><dd><a href={`tel:${customer.phone}`}>{customer.phone}</a></dd></div>
            <div><dt>Joined</dt><dd>{formatDate(customer.joined_at)}</dd></div>
          </dl>
          <h3>Agreed to</h3>
          {customer.consents.length === 0 && <p className="muted">Nothing recorded.</p>}
          <dl>
            {customer.consents.map((consent) => (
              <div key={consent.purpose}>
                <dt>{consent.purpose_display}</dt>
                <dd>{consent.granted ? 'Yes' : 'No'}, on {formatDate(consent.answered_at)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <AddressList title="Saved addresses" addresses={customer.saved_addresses} empty="No saved addresses." />
        <AddressList title="Addresses on orders" addresses={customer.order_addresses} empty="No orders yet." />
      </div>
      <section className="admin-panel" aria-label="Orders">
        <h2>Orders</h2>
        {customer.orders.length === 0 ? <p className="muted">No orders yet.</p> : (
          <div className="table-scroll">
            <table className="stack-table">
              <thead>
                <tr><th>Order</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th></tr>
              </thead>
              <tbody>
                {customer.orders.map((order) => (
                  <tr key={order.id}>
                    <td><Link to={`/orders/${order.id}`}>{order.code}</Link></td>
                    <td data-label="Date">{formatDate(order.created_at)}</td>
                    <td data-label="Total">{formatRupees(order.amount)}</td>
                    <td data-label="Payment">
                      {order.payment_method_display}: {order.payment_display}
                    </td>
                    <td data-label="Status">
                      <span className={`badge status-${order.status}`}>{order.status_display}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
