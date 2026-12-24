import { useState, type FormEvent } from 'react'
import { PERIODS } from '../sales'
import type { SalesPeriod } from '../staffApi'

interface SalesPeriodFormProps {
  period: SalesPeriod
  first: string
  last: string
  onPeriod: (period: SalesPeriod) => void
  onDates: (first: string, last: string) => void
}

export function SalesPeriodForm({ period, first, last, onPeriod, onDates }: SalesPeriodFormProps) {
  const [from, setFrom] = useState(first)
  const [to, setTo] = useState(last)

  function show(event: FormEvent) {
    event.preventDefault()
    onDates(from, to)
  }

  return (
    <div className="sales-period">
      <div className="admin-actions" role="group" aria-label="Period">
        {PERIODS.map((item) => (
          <button
            key={item.period}
            type="button"
            className={`admin-button ${item.period === period ? '' : 'secondary'}`}
            aria-pressed={item.period === period}
            onClick={() => onPeriod(item.period)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <form className="sales-dates" onSubmit={show}>
          <label>From<input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <button className="admin-button">Show</button>
        </form>
      )}
    </div>
  )
}
