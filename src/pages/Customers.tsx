import { useCallback, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, formatRupees } from '../format'
import { searchCustomers, type CustomerSearch, type CustomerSort } from '../staffApi'
import { useResource } from '../useResource'

const SORTS: { sort: CustomerSort; label: string }[] = [
  { sort: 'NEWEST', label: 'Newest first' },
  { sort: 'LAST_ORDER', label: 'Last order' },
  { sort: 'SPENT', label: 'Amount spent' },
]

// Look a customer up. The search is not kept in the address: it can be a phone number,
// and the browser remembers addresses.
export function Customers({ onAuthLost }: { onAuthLost: () => void }) {
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState<CustomerSearch>({ search: '', sort: 'NEWEST', page: 1 })
  const load = useCallback(() => searchCustomers(query), [query])
  const { data, loading, error, reload } = useResource(load, onAuthLost)

  function find(event: FormEvent) {
    event.preventDefault()
    setQuery({ ...query, search: typed.trim(), page: 1 })
  }

  const before = data ? (data.page - 1) * data.page_size : 0
  return (
    <>
      <div className="admin-head">
        <div>
          <span className="admin-eyebrow">Who buys from the mill</span>
          <h1>Customers</h1>
        </div>
      </div>
      <form className="customer-search" role="search" onSubmit={find}>
        <label>
          Name, phone or order number
          <input type="search" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <button className="admin-button">Search</button>
        <label>
          Sort by
          <select
            value={query.sort}
            onChange={(event) => {
              const chosen = SORTS.find((item) => item.sort === event.target.value)
              if (chosen) setQuery({ ...query, sort: chosen.sort, page: 1 })
            }}
          >
            {SORTS.map((item) => <option key={item.sort} value={item.sort}>{item.label}</option>)}
          </select>
        </label>
      </form>

      {loading && !data && <p className="admin-state" role="status">Looking up customers…</p>}
      {!loading && error && (
        <div className="admin-state error" role="alert">
          <p>{error}</p>
          <button className="admin-button secondary" onClick={() => void reload()}>Try again</button>
        </div>
      )}
      {!loading && !error && data?.count === 0 && (
        <p className="admin-state" role="status">
          {query.search ? 'No customer matches this search.' : 'No customers yet.'}
        </p>
      )}
      {!error && data && data.count > 0 && (
        <section className="admin-panel" aria-label="Customer list" aria-busy={loading}>
          <div className="table-scroll">
            <table className="stack-table">
              <thead>
                <tr>
                  <th>Customer</th><th>Phone</th><th>City</th><th>Joined</th>
                  <th>Orders</th><th>Spent</th><th>Last order</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((customer) => (
                  <tr key={customer.id}>
                    <td><Link to={`/customers/${customer.id}`}>{customer.name || 'No name yet'}</Link></td>
                    <td data-label="Phone">ends in {customer.phone_last4}</td>
                    <td data-label="City">{customer.city || '—'}</td>
                    <td data-label="Joined">{formatDate(customer.joined_at)}</td>
                    <td data-label="Orders">{customer.orders}</td>
                    <td data-label="Spent">{formatRupees(customer.spent)}</td>
                    <td data-label="Last order">
                      {customer.last_order_at ? formatDate(customer.last_order_at) : 'None yet'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="page-line">
            <button
              className="admin-button secondary"
              disabled={data.page === 1}
              onClick={() => setQuery({ ...query, page: data.page - 1 })}
            >
              Previous
            </button>
            <span role="status">
              {loading ? 'Looking up customers…' : `${before + 1} to ${before + data.results.length} of ${data.count}`}
            </span>
            <button
              className="admin-button secondary"
              disabled={before + data.results.length >= data.count}
              onClick={() => setQuery({ ...query, page: data.page + 1 })}
            >
              Next
            </button>
          </div>
        </section>
      )}
    </>
  )
}
