import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AuthError,
  createLabReport,
  fetchBatches,
  fetchLabReports,
  setLabReportCleared,
  type LabReport,
} from '../staffApi'
import { useResource } from '../useResource'

// Compliance belongs to the physical lot. Lab evidence is currently optional for
// commerce; clearance continues to control Certificate of Origin publication.
export function Compliance({ onAuthLost }: { onAuthLost: () => void }) {
  const reportsResource = useResource(fetchLabReports, onAuthLost)
  const batchesResource = useResource(fetchBatches, onAuthLost)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [batch, setBatch] = useState('')
  const [labName, setLabName] = useState('')
  const [reportDate, setReportDate] = useState('')
  const [moisture, setMoisture] = useState('')
  const [bestBefore, setBestBefore] = useState('')
  const [fssaiLicence, setFssaiLicence] = useState('')
  const [sulphurDetected, setSulphurDetected] = useState(false)
  const [isCleared, setIsCleared] = useState(false)

  const reports = reportsResource.data ?? []
  const availableBatches = (batchesResource.data ?? []).filter(
    (candidate) => (
      !candidate.is_expired
      && candidate.status !== 'CLOSED'
      && !reports.some((report) => report.batch === candidate.id)
    ),
  )

  function handleError(err: unknown, fallback: string) {
    if (err instanceof AuthError) return onAuthLost()
    reportsResource.setError(err instanceof Error ? err.message : fallback)
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    setCreating(true)
    reportsResource.setError('')
    try {
      await createLabReport({
        batch: Number(batch),
        lab_name: labName.trim(),
        report_date: reportDate,
        sulphur_detected: sulphurDetected,
        moisture_pct: moisture || null,
        best_before: bestBefore || null,
        fssai_licence: fssaiLicence.trim(),
        is_cleared: isCleared,
      })
      setBatch('')
      setLabName('')
      setReportDate('')
      setMoisture('')
      setBestBefore('')
      setFssaiLicence('')
      setSulphurDetected(false)
      setIsCleared(false)
      await reportsResource.reload()
    } catch (err) {
      handleError(err, 'Could not attach the lab report.')
    } finally {
      setCreating(false)
    }
  }

  async function toggle(report: LabReport) {
    setBusyId(report.id)
    reportsResource.setError('')
    try {
      const updated = await setLabReportCleared(report.id, !report.is_cleared)
      reportsResource.setData((previous) => (
        (previous ?? []).map((item) => item.id === updated.id ? updated : item)
      ))
    } catch (err) {
      handleError(err, 'Could not update the lab report.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <div className="head">
        <div><h1>Compliance</h1><div className="sub">Record optional lab evidence and manage certificate clearance</div></div>
      </div>
      {(reportsResource.error || batchesResource.error) && (
        <div className="error" role="alert">{reportsResource.error || batchesResource.error}</div>
      )}

      <form className="admin-panel compliance-form" onSubmit={create}>
        <div className="panel-head">
          <div><span className="admin-eyebrow">Optional evidence</span><h2>Attach a lab report</h2></div>
          <Link to="/batches">Create a batch first</Link>
        </div>
        <div className="form-grid">
          <label>
            Batch
            <select required disabled={creating || batchesResource.loading} value={batch} onChange={(event) => setBatch(event.target.value)}>
              <option value="">Select a current unreported batch…</option>
              {availableBatches.map((item) => (
                <option key={item.id} value={item.id}>{item.batch_code} · made {item.manufactured_on}</option>
              ))}
            </select>
          </label>
          <label>
            Laboratory
            <input required maxLength={120} disabled={creating} value={labName} onChange={(event) => setLabName(event.target.value)} />
          </label>
          <label>
            Report date
            <input required type="date" disabled={creating} value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
          </label>
          <label>
            Moisture %
            <input type="number" min="0" max="100" step="0.1" disabled={creating} value={moisture} onChange={(event) => setMoisture(event.target.value)} />
          </label>
          <label>
            Best before
            <input type="date" disabled={creating} value={bestBefore} onChange={(event) => setBestBefore(event.target.value)} />
          </label>
          <label>
            FSSAI licence
            <input maxLength={30} disabled={creating} value={fssaiLicence} onChange={(event) => setFssaiLicence(event.target.value)} />
          </label>
        </div>
        <div className="compliance-checks">
          <label><input type="checkbox" disabled={creating} checked={sulphurDetected} onChange={(event) => setSulphurDetected(event.target.checked)} /> Sulphur detected</label>
          <label><input type="checkbox" disabled={creating} checked={isCleared} onChange={(event) => setIsCleared(event.target.checked)} /> Mark report cleared for certificate publication</label>
        </div>
        <button className="admin-button" type="submit" disabled={creating || !batch || !labName.trim() || !reportDate}>
          {creating ? 'Attaching…' : 'Attach report'}
        </button>
        {!batchesResource.loading && availableBatches.length === 0 && (
          <p className="muted compliance-hint">Every current batch already has a report, or no current batches exist yet.</p>
        )}
      </form>

      <div className="panel">
        {reportsResource.loading ? (
          <div className="loading">Loading lab reports…</div>
        ) : reports.length === 0 ? (
          <div className="loading">No lab reports yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Batch</th><th>Lab</th><th>Report date</th><th>Sulphur</th><th>Cleared</th><th>Action</th></tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id}>
                  <td>{report.batch_code}</td>
                  <td>{report.lab_name}</td>
                  <td>{report.report_date}</td>
                  <td>{report.sulphur_label}</td>
                  <td>
                    <span className={`badge status-${report.is_cleared ? 'DELIVERED' : 'PENDING'}`}>
                      {report.is_cleared ? 'CLEARED' : 'PENDING'}
                    </span>
                  </td>
                  <td>
                    <button className="action" disabled={busyId === report.id} onClick={() => void toggle(report)}>
                      {report.is_cleared ? 'Revoke' : 'Clear lot'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
