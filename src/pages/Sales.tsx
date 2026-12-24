import { useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SalesOrdersPanel } from '../components/SalesOrdersPanel'
import { SalesPeriodForm } from '../components/SalesPeriodForm'
import { SalesReport } from '../components/SalesReport'
import { dayRange, isSalesSet, salesQueryOf } from '../sales'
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
  const asked = [period, first_day, last_day].join()
  const loadSales = useCallback(async () => {
    if (!isComplete) return null
    const report = await fetchSales({
      period, ...(first_day && last_day && { first_day, last_day }), ...(group && { group }),
    })
    return { asked, report }
  }, [isComplete, asked, period, first_day, last_day, group])
  const sales = useResource(loadSales, onAuthLost)
  // Never the numbers of another period. Other bars for the same one keep the page in place.
  const report = sales.data?.asked === asked && !sales.error ? sales.data.report : null

  const show = params.get('show')
  const opened = isSalesSet(show) ? show : null
  const from = params.get('from') ?? report?.current.first_day
  const to = params.get('to') ?? report?.current.last_day
  const days = (summary: SalesSummary) => dayRange(summary.first_day, summary.last_day)
  const loadOrders = useCallback(async () => (
    opened && from && to ? fetchSalesOrders({ set: opened, first_day: from, last_day: to }) : null
  ), [opened, from, to])
  const orders = useResource(loadOrders, onAuthLost)

  // Closing the orders returns to the number that opened them.
  const opener = useRef<Element | null>(null)
  useEffect(() => {
    if (!opened && opener.current instanceof HTMLElement) opener.current.focus()
  }, [opened])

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
          <p>{report
            ? `${days(report.current)}, compared with ${days(report.previous)}`
            : 'Online orders count when paid, cash when delivered.'}</p>
        </div>
      </div>
      <SalesPeriodForm
        key={`${params.get('first')} ${params.get('last')}`}
        period={period}
        first={params.get('first') ?? ''}
        last={params.get('last') ?? ''}
        onPeriod={(next) => setParams({ period: next })}
        onDates={(first, last) => setParams({ period: 'custom', first, last })}
      />

      {!isComplete && <p className="admin-empty">Choose both dates.</p>}
      {isComplete && sales.loading && !report && <p className="admin-state" role="status">Adding up the sales…</p>}
      {!sales.loading && sales.error && (
        <div className="admin-state error" role="alert">
          <p>{sales.error}</p>
          <button className="admin-button secondary" onClick={() => void sales.reload()}>Try again</button>
        </div>
      )}
      {report && (
        <>
          {opened && from && to && (
            <SalesOrdersPanel
              set={opened}
              days={opened === 'CASH_UNDATED' ? 'All dates' : dayRange(from, to)}
              orders={orders.data}
              loading={orders.loading}
              error={orders.error}
              onRetry={() => void orders.reload()}
              onClose={() => go({})}
            />
          )}
          <SalesReport
            sales={report}
            onOpen={(set, bar) => {
              opener.current = document.activeElement
              go({ show: set, ...(bar && { from: bar.first_day, to: bar.last_day }) })
            }}
            onGroup={(next) => go({ group: next })}
          />
        </>
      )}
    </>
  )
}
