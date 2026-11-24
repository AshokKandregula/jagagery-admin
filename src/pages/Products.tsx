import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthError, fetchProducts, publishProduct, unpublishProduct, type StaffProduct } from '../staffApi'
import { useResource } from '../useResource'

// Catalog publication controls visibility only. Stock availability is calculated separately
// from valid variant-to-lot inventory allocations.
export function Products({ onAuthLost }: { onAuthLost: () => void }) {
  const { data, loading, error, setData, setError } = useResource(fetchProducts, onAuthLost)
  const [busyId, setBusyId] = useState<number | null>(null)

  async function toggle(p: StaffProduct) {
    setBusyId(p.id)
    setError('')
    try {
      const updated = p.is_published ? await unpublishProduct(p.id) : await publishProduct(p.id)
      setData((prev) => (prev ?? []).map((x) => (x.id === updated.id ? updated : x)))
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setError(err instanceof Error ? err.message : 'Could not update the product.')
    } finally {
      setBusyId(null)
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
              <tr><th>Product</th><th>Type</th><th>SKUs</th><th>State</th><th>Action</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.jaggery_type_display}</td>
                  <td>{p.variants.map((v) => v.sku).filter(Boolean).join(', ') || '—'}</td>
                  <td>
                    <span className={`badge status-${p.is_published ? 'DELIVERED' : 'PENDING'}`}>
                      {p.is_published ? 'PUBLISHED' : 'DRAFT'}
                    </span>
                  </td>
                  <td>
                    <button className="action" disabled={busyId === p.id} onClick={() => void toggle(p)}>
                      {p.is_published ? 'Unpublish' : 'Publish'}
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
