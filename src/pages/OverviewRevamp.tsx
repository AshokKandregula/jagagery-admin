import { Link } from 'react-router-dom'
import { fetchDashboard, type Dashboard } from '../staffApi'
import { useResource } from '../useResource'

function alertTarget(alert: Dashboard['alerts'][number]): string {
  if (alert.kind === 'LOW_STOCK') return '/inventory'
  if (alert.kind === 'PAYMENT' && alert.resource_id) return `/orders/${alert.resource_id}`
  if (alert.kind === 'LAB_PENDING') return '/compliance'
  if (alert.kind === 'NEAR_EXPIRY' || alert.kind === 'UNALLOCATED_LOT') {
    return alert.resource_id ? `/batches/${alert.resource_id}` : '/batches'
  }
  return '/'
}

export function OverviewRevamp({ onAuthLost }: { onAuthLost: () => void }) {
  const { data, loading, error, reload } = useResource(fetchDashboard, onAuthLost)

  function exportQueue() {
    if (!data) return
    const rows = [
      ['Order', 'Customer', 'Items', 'Value', 'State'],
      ...data.queue.map((row) => [
        row.code, row.customer_name, row.items_summary, row.value, row.status,
      ]),
    ]
    const csv = rows.map((row) => (
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    )).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mill-queue.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return <div className="admin-state"><span className="spinner" />Reading today’s mill queue…</div>
  }
  if (error || !data) {
    return (
      <div className="admin-state error">
        <p>{error || 'Dashboard unavailable.'}</p>
        <button className="admin-button secondary" onClick={() => void reload()}>Try again</button>
      </div>
    )
  }

  const openLotProducts = data.open_lot?.product_names.join(', ') || 'Unallocated lot'
  return (
    <>
      <div className="admin-head">
        <div>
          <span className="admin-eyebrow">Mill operations</span>
          <h1>Good morning.</h1>
          <p>{data.queue.length} orders need attention before the next pickup.</p>
        </div>
        <div className="admin-actions">
          <button className="admin-button secondary" onClick={exportQueue}>Export CSV</button>
          <Link className="admin-button" to="/batches">Open a new lot</Link>
        </div>
      </div>

      <section className="admin-kpis">
        <article><span>Orders today</span><strong>{data.orders_today.total}</strong><small>{data.orders_today.paid} paid · {data.orders_today.cod} COD</small></article>
        <article><span>Revenue today</span><strong>₹{Number(data.revenue_today).toLocaleString('en-IN')}</strong><small>Confirmed payments</small></article>
        <article><span>Open lot</span><strong>{data.open_lot ? `${Number(data.open_lot.remaining_kg).toFixed(0)} kg` : '—'}</strong><small>{data.open_lot ? `${data.open_lot.code} · ${openLotProducts}` : 'No open lot'}</small></article>
        <article><span>Low-stock SKUs</span><strong>{data.low_stock_skus}</strong><small>{data.near_expiry_lots} near expiry · {data.unallocated_lots} unallocated</small></article>
      </section>

      <div className="overview-grid">
        <section className="admin-panel queue-panel">
          <div className="panel-head">
            <div><span className="admin-eyebrow">Today’s queue</span><h2>Pack before 3 pm</h2></div>
            <Link to="/orders">All orders →</Link>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Value</th><th>State</th></tr></thead>
              <tbody>
                {data.queue.map((row) => (
                  <tr key={row.id}>
                    <td><Link to={`/orders/${row.id}`}>{row.code}</Link></td>
                    <td>{row.customer_name}</td>
                    <td>{row.items_summary}</td>
                    <td>₹{row.value}</td>
                    <td><span className={`badge status-${row.status}`}>{row.status_display}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.queue.length === 0 && <div className="admin-empty">Queue clear. The mill can breathe.</div>}
        </section>

        <aside className="overview-side">
          {data.open_lot && (
            <section className="admin-panel lot-burn">
              <span className="admin-eyebrow">Open lot</span>
              <div className="lot-title"><h2>{data.open_lot.code}</h2><span>{data.open_lot.percent_left}% left</span></div>
              <div className="burn-track"><span style={{ width: `${data.open_lot.percent_left}%` }} /></div>
              <dl>
                <div><dt>Pressed</dt><dd>{Number(data.open_lot.pressed_kg).toFixed(0)} kg</dd></div>
                <div><dt>Remaining</dt><dd>{Number(data.open_lot.remaining_kg).toFixed(0)} kg</dd></div>
              </dl>
              <Link to={`/batches/${data.open_lot.id}`}>Open lot record →</Link>
            </section>
          )}
          <section className="admin-panel needs">
            <span className="admin-eyebrow">Needs you</span>
            <h2>{data.alerts.length || 'Nothing'} {data.alerts.length === 1 ? 'task' : 'tasks'}</h2>
            {data.alerts.map((alert) => (
              <Link className="need-row" to={alertTarget(alert)} key={`${alert.kind}-${alert.message}`}>
                <span aria-hidden="true">!</span><p>{alert.message}</p>
              </Link>
            ))}
            {!data.alerts.length && <p className="admin-empty">No blocked work.</p>}
          </section>
        </aside>
      </div>
    </>
  )
}
