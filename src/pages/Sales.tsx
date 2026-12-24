import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SalesOrdersPanel } from '../components/SalesOrdersPanel'
import { SalesPeriodForm } from '../components/SalesPeriodForm'
import { SalesReport } from '../components/SalesReport'
import { dayRange, isSalesSet, salesQueryOf, SET_TITLE } from '../sales'
import { fetchSales, fetchSalesOrders, type SalesSummary } from '../staffApi'
import { useResource } from '../useResource'

// What was sold in a period. The period and the opened number live in the address, so
// Back closes the orders and a link opens the same page.
export function Sales({ onAuthLost }: { onAuthLost: () => void }) {
  const [params, setParams] = useSearchParams()
  const query = salesQueryOf(params)
  const period = query?.period ?? 'custom'
  const { group, first_day, last_day } = query ?? {}
  const isComplete = query !== null
  const loadSales = useCallback(async () => (
    isComplete ? fetchSales({
      period, ...(first_day && last_day && { first_day, last_day }), ...(group && { group }),
    }) : null
  ), [isComplete, period, first_day, last_day, group])
  const sales = useResource(loadSales, onAuthLost)

  const show = params.get('show')
  const opened = isSalesSet(show) ? show : null
  const from = params.get('from') ?? sales.data?.current.first_day
  const to = params.get('to') ?? sales.data?.current.last_day
  const days = (summary: SalesSummary) => dayRange(summary.first_day, summary.last_day)
  const loadOrders = useCallback(async () => (
    opened && from && to ? fetchSalesOrders({ set: opened, first_day: from, last_day: to }) : null
  ), [opened, from, to])
  const orders = useResource(loadOrders, onAuthLost)

  /** Change these parts of the address. Without `show`, the opened orders close. */
  function go(changes: Record<string, string>) {
    const kept = Object.fromEntries(
      [...params].filter(([name]) => ['period', 'group', 'first', 'last'].includes(name)),
    )
    setParams({ ...kept, ...changes })
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <span className="admin-eyebrow">What the mill earned</span>
          <h1>Sales</h1>
          <p>{sales.data
            ? `${days(sales.data.current)}, compared with ${days(sales.data.previous)}`
            : 'Online orders count when paid, cash when delivered.'}</p>
        </div>
      </div>
      <SalesPeriodForm
        period={period}
        first={params.get('first') ?? ''}
        last={params.get('last') ?? ''}
        onPeriod={(next) => setParams({ period: next })}
        onDates={(first, last) => setParams({ period: 'custom', first, last })}
      />

      {!isComplete && <p className="admin-empty">Choose both dates.</p>}
      {isComplete && sales.loading && <p className="admin-state" role="status">Adding up the sales…</p>}
      {!sales.loading && sales.error && (
        <div className="admin-state error" role="alert">
          <p>{sales.error}</p>
          <button className="admin-button secondary" onClick={() => void sales.reload()}>Try again</button>
        </div>
      )}
      {isComplete && !sales.loading && !sales.error && sales.data && (
        <>
          {opened && from && to && (
            <SalesOrdersPanel
              title={SET_TITLE[opened]}
              days={opened === 'CASH_UNDATED' ? 'All dates' : dayRange(from, to)}
              orders={orders.data}
              loading={orders.loading}
              error={orders.error}
              onRetry={() => void orders.reload()}
              onClose={() => go({})}
            />
          )}
          <SalesReport
            sales={sales.data}
            onOpen={(set, days) => go({
              show: set, ...(days && { from: days.first_day, to: days.last_day }),
            })}
            onGroup={(next) => go({ group: next })}
          />
        </>
      )}
    </>
  )
}
