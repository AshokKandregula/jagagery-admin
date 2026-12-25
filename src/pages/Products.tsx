import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AuthError, fetchProducts, publishProduct, setProductGstRate, unpublishProduct, type StaffProduct,
} from '../staffApi'
import { GST_RATE_MAX, GST_RATE_MESSAGE, GST_RATE_MIN, formatGstRate, normaliseGstRate, sameGstRate } from '../gstRate'
import { useResource } from '../useResource'

// Catalog publication controls visibility only. Stock availability is calculated separately
// from valid variant-to-lot inventory allocations.
export function Products({ onAuthLost }: { onAuthLost: () => void }) {
  const { data, loading, error, setData, setError } = useResource(fetchProducts, onAuthLost)
  // Unsaved GST edits by product id. No entry means the row shows the saved rate.
  const [gstDrafts, setGstDrafts] = useState<Record<number, string>>({})
  // Products with a write (publish, unpublish or GST save) in flight. A row allows one
  // write at a time, and a set means a finishing write only unlocks its own row.
  const [writingIds, setWritingIds] = useState<ReadonlySet<number>>(new Set())

  function setWriting(id: number, writing: boolean) {
    setWritingIds((current) => {
      const next = new Set(current)
      if (writing) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function clearGstDraft(id: number) {
    setGstDrafts(({ [id]: _dropped, ...rest }) => rest)
  }

  async function saveGstRate(p: StaffProduct) {
    const typed = gstDrafts[p.id] ?? formatGstRate(p.gst_rate)
    const rate = normaliseGstRate(typed)
    if (rate === null) {
      setError(GST_RATE_MESSAGE)
      return
    }
    setWriting(p.id, true)
    setError('')
    try {
      const updated = await setProductGstRate(p.id, rate)
      setData((prev) => (prev ?? []).map((x) => (x.id === updated.id ? updated : x)))
      clearGstDraft(p.id)
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      // The input goes back to the saved rate so the row never shows a value the server refused.
      clearGstDraft(p.id)
      setError('Could not update the GST rate.')
    } finally {
      setWriting(p.id, false)
    }
  }

  async function toggle(p: StaffProduct) {
    setWriting(p.id, true)
    setError('')
    try {
      const updated = p.is_published ? await unpublishProduct(p.id) : await publishProduct(p.id)
      setData((prev) => (prev ?? []).map((x) => (x.id === updated.id ? updated : x)))
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setError(err instanceof Error ? err.message : 'Could not update the product.')
    } finally {
      setWriting(p.id, false)
    }
  }

  const products = data ?? []
  return (
    <>
      <div className="head">
        <div><h1>Products</h1><div className="sub">Publish or hide catalog items</div></div>
        <Link className="admin-button" to="/products/new">Add product</Link>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="catalog-release-note">
        Product publication controls catalog visibility. <Link to="/inventory">Inventory</Link> controls
        {' '}availability by linking an existing variant to an open, current lot with stock. Lab evidence can be added separately. Published products with no
        {' '}sellable stock remain visible as out of stock.
      </div>
      <div className="panel">
        {loading ? (
          <div className="loading">Loading products…</div>
        ) : products.length === 0 ? (
          <div className="admin-empty product-empty">
            <p>No products yet.</p>
            <Link className="admin-button" to="/products/new">Add product</Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr><th>Product</th><th>Type</th><th>SKUs</th><th>GST %</th><th>State</th><th>Action</th></tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const gstValue = gstDrafts[p.id] ?? formatGstRate(p.gst_rate)
                // One write at a time per product: a publish and a GST save must not overlap.
                const rowBusy = writingIds.has(p.id)
                return (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.jaggery_type_display}</td>
                    <td>{p.variants.map((v) => v.sku).filter(Boolean).join(', ') || '—'}</td>
                    <td>
                      <input
                        type="number" min={GST_RATE_MIN} max={GST_RATE_MAX} step="0.01"
                        aria-label={`GST rate for ${p.name}`}
                        disabled={rowBusy}
                        value={gstValue}
                        onChange={(event) => {
                          setError('')
                          setGstDrafts((current) => ({ ...current, [p.id]: event.target.value }))
                        }}
                      />
                      {' '}
                      <button
                        className="action"
                        aria-label={`Save GST rate for ${p.name}`}
                        disabled={rowBusy || sameGstRate(gstValue, p.gst_rate)}
                        onClick={() => void saveGstRate(p)}
                      >Save</button>
                    </td>
                    <td>
                      <span className={`badge status-${p.is_published ? 'DELIVERED' : 'PENDING'}`}>
                        {p.is_published ? 'PUBLISHED' : 'DRAFT'}
                      </span>
                      {p.is_published && p.is_in_shop === false && (
                        <div className="error">Not in the shop: see its label facts</div>
                      )}
                    </td>
                    <td>
                      <button className="action" disabled={rowBusy} onClick={() => void toggle(p)}>
                        {p.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                      {' '}
                      <Link to={`/products/${p.id}/label`} aria-label={`Label facts of ${p.name}`}>Label facts</Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
