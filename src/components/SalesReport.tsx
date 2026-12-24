import { barLabel, barWidths, formatRupees, groupOf, SET_TITLE } from '../sales'
import type { Sales, SalesGroup, SalesSet } from '../staffApi'

interface SalesReportProps {
  sales: Sales
  onOpen: (set: SalesSet, days?: { first_day: string; last_day: string }) => void
  onGroup: (group: SalesGroup) => void
}

interface NumberButtonProps {
  label: string
  value: string
  onClick: () => void
}

function NumberButton({ label, value, onClick }: NumberButtonProps) {
  return (
    <button className="sales-number" onClick={onClick}>
      <span>{label}</span> <strong>{value}</strong>
    </button>
  )
}

/** Every number of the period. A number with orders behind it is a button. */
export function SalesReport({ sales, onOpen, onGroup }: SalesReportProps) {
  const { current, previous, refunds, outside_sales: outside, undated_cash: undated } = sales
  const widths = barWidths(sales.chart.map((bar) => bar.amount))
  const line = (set: SalesSet, value: string) => (
    <NumberButton label={SET_TITLE[set]} value={value} onClick={() => onOpen(set)} />
  )

  return (
    <>
      <section className="admin-kpis" aria-label="Totals">
        <article>
          {line('TOTAL', formatRupees(current.total_sales))}
          <small>Before: {formatRupees(previous.total_sales)}</small>
        </article>
        <article>
          {line('ORDERS', String(current.orders))}
          <small>Before: {previous.orders}</small>
        </article>
        <article>
          <span>Average order</span>
          <strong>{formatRupees(current.average_order)}</strong>
          <small>Before: {formatRupees(previous.average_order)}</small>
        </article>
        <article>
          {line('CUSTOMERS', String(current.customers))}
          <button className="sales-link" onClick={() => onOpen('NEW_CUSTOMERS')}>
            {current.new_customers} new
          </button>
          <small>Before: {previous.customers}, {previous.new_customers} new</small>
        </article>
      </section>
      {current.orders === 0 && <p className="admin-empty">No sales in this period.</p>}

      <div className="sales-grid">
        <section className="admin-panel">
          <div className="panel-head"><h2>By payment type</h2></div>
          <ul className="sales-lines">
            {sales.payment_types.map((row) => (
              <li key={row.type}>
                {line(row.type, formatRupees(row.amount))}
                <small>{row.orders} {row.orders === 1 ? 'order' : 'orders'}</small>
              </li>
            ))}
            <li>
              {line('REFUNDS', formatRupees(refunds.orders ? `-${refunds.amount}` : refunds.amount))}
              <small>{refunds.orders} {refunds.orders === 1 ? 'refund' : 'refunds'}</small>
            </li>
            <li className="sales-sum">
              <span>Total sales</span>
              <strong>{formatRupees(current.total_sales)}</strong>
            </li>
            <li className="sales-aside">
              <span>GST in these orders, before refunds</span>
              <strong>{formatRupees(current.gst)}</strong>
            </li>
          </ul>
          <h3>Not in the total</h3>
          <ul className="sales-lines">
            <li>
              {line('CASH_TO_COLLECT', formatRupees(sales.cash_to_collect.amount))}
              <small>{sales.cash_to_collect.orders} placed in this period and not delivered yet</small>
            </li>
          </ul>
          {(outside.paid.orders > 0 || outside.given_back.orders > 0) && (
            <>
              <h3>Outside sales</h3>
              <ul className="sales-lines">
                <li>{line('OUTSIDE_PAID', formatRupees(outside.paid.amount))}</li>
                <li>
                  {line('OUTSIDE_GIVEN_BACK', formatRupees(
                    outside.given_back.orders ? `-${outside.given_back.amount}` : outside.given_back.amount,
                  ))}
                </li>
              </ul>
              <p className="muted">Online sales and this money together are what Razorpay took on these days.</p>
            </>
          )}
          {undated.orders > 0 && (
            <p className="catalog-release-note sales-note">
              {undated.orders} delivered cash {undated.orders === 1 ? 'order' : 'orders'} worth
              {' '}{formatRupees(undated.amount)} {undated.orders === 1 ? 'has' : 'have'} no delivery date, because
              {' '}dates were not kept then. This is not in any total.
              {' '}<button className="sales-link" onClick={() => onOpen('CASH_UNDATED')}>Show</button>
            </p>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-head"><h2>Orders by status</h2></div>
          <p className="muted">Orders placed in this period, as they are now.</p>
          <ul className="sales-lines">
            {sales.statuses.map((row) => (
              <li key={row.status}>
                <NumberButton label={row.status_display} value={String(row.orders)} onClick={() => onOpen(row.status)} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="admin-panel sales-chart" aria-label="Sales chart">
        <div className="panel-head">
          <h2>Sales over time</h2>
          <label>One bar is
            <select
              value={sales.group}
              onChange={(event) => onGroup(groupOf(event.target.value) ?? sales.group)}
            >
              <option value="day">a day</option>
              <option value="week">a week</option>
              <option value="month">a month</option>
            </select>
          </label>
        </div>
        <ul>
          {sales.chart.map((bar, index) => (
            <li key={bar.first_day}>
              <button onClick={() => onOpen('TOTAL', bar)}>
                <span>{barLabel(bar, sales.group)}</span>{' '}
                <i aria-hidden="true"><b style={{ width: `${widths[index]}%` }} /></i>
                <strong>{formatRupees(bar.amount)}</strong>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
