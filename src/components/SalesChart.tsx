import { formatRupees } from '../format'
import { barLabel, barWidths, groupOf } from '../sales'
import type { Sales, SalesBar, SalesGroup } from '../staffApi'

interface SalesChartProps {
  sales: Sales
  onOpen: (set: 'TOTAL', days: SalesBar) => void
  onGroup: (group: SalesGroup) => void
}

/** One row per day, week or month, with its amount as a bar and in words. */
export function SalesChart({ sales, onOpen, onGroup }: SalesChartProps) {
  const widths = barWidths(sales.chart.map((bar) => bar.amount))
  return (
    <section className="admin-panel sales-chart" aria-label="Sales chart">
      <div className="panel-head">
        <h2>Sales over time</h2>
        <label>
          One bar is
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
  )
}
