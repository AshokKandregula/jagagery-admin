import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthError, createBatch, fetchBatches } from '../staffApi'
import { useResource } from '../useResource'

// Lots describe production and compliance independently. Product variants are linked only
// later, when packaged stock is allocated from Inventory.
export function Batches({ onAuthLost }: { onAuthLost: () => void }) {
  const batches = useResource(fetchBatches, onAuthLost)

  const [code, setCode] = useState('')
  const [made, setMade] = useState('')
  const [expires, setExpires] = useState('')
  const [pressed, setPressed] = useState('')
  const [busy, setBusy] = useState(false)

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    batches.setError('')
    try {
      await createBatch({
        batch_code: code,
        manufactured_on: made,
        expires_on: expires,
        pressed_kg: pressed,
        remaining_kg: pressed,
        status: 'OPEN',
      })
      setCode('')
      setMade('')
      setExpires('')
      setPressed('')
      await batches.reload()
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      batches.setError(err instanceof Error ? err.message : 'Could not create the batch.')
    } finally {
      setBusy(false)
    }
  }

  const rows = batches.data ?? []
  const canSubmit = Boolean(code && made && expires && pressed)

  return (
    <>
      <div className="head">
        <div><h1>Batches &amp; lots</h1><div className="sub">Record production lots independently; allocate variants from Inventory later</div></div>
      </div>
      {batches.error && <div className="error" role="alert">{batches.error}</div>}

      <form className="panel inline-form" onSubmit={add}>
        <input required disabled={busy} placeholder="Batch code" aria-label="Batch code" value={code} onChange={(e) => setCode(e.target.value)} />
        <input required disabled={busy} type="date" aria-label="Manufactured on" value={made} onChange={(e) => setMade(e.target.value)} />
        <input required disabled={busy} type="date" aria-label="Expires on" value={expires} onChange={(e) => setExpires(e.target.value)} />
        <input required disabled={busy} type="number" min="0" step="0.01" placeholder="Pressed kg" aria-label="Pressed kilograms" value={pressed} onChange={(e) => setPressed(e.target.value)} />
        <button type="submit" className="action" disabled={busy || !canSubmit}>Add batch</button>
      </form>

      <div className="panel">
        {batches.loading ? (
          <div className="loading">Loading batches…</div>
        ) : rows.length === 0 ? (
          <div className="loading">No batches yet.</div>
        ) : (
          <div className="table-scroll"><table>
            <thead>
              <tr><th>Batch</th><th>Pressed</th><th>Remaining</th><th>Made</th><th>State</th></tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><Link to={`/batches/${b.id}`}>{b.batch_code}</Link></td>
                  <td>{b.pressed_kg} kg</td>
                  <td>{b.remaining_kg} kg</td>
                  <td>{b.manufactured_on}</td>
                  <td>
                    <span className={`badge status-${b.is_expired ? 'CANCELLED' : 'DELIVERED'}`}>
                      {b.is_expired ? 'EXPIRED' : b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  )
}
