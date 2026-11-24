import { useEffect, useState } from 'react'
import { fetchProducts, type Product } from '../api'

// Admin Overview — the mill dashboard (design 3k). KPIs derived live from the catalog;
// order queue + lot burn-down are wired once the backend exposes staff endpoints.
export function Overview() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const published = products.filter((p) => p.is_published).length
  const skus = products.reduce((n, p) => n + p.variants.length, 0)

  return (
    <>
      <div className="head">
        <div>
          <h1>Overview</h1>
          <div className="sub">Signed in as Mill Lead</div>
        </div>
        <button className="badge" style={{ cursor: 'pointer' }}>Open a new lot</button>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="label">Orders today</div><div className="value">14</div><div className="note">9 paid, 5 COD</div></div>
        <div className="kpi"><div className="label">Revenue today</div><div className="value">₹9,480</div><div className="note">+18% vs last Mon</div></div>
        <div className="kpi"><div className="label">Published products</div><div className="value">{loading ? '—' : published}</div><div className="note">{skus} SKUs live</div></div>
        <div className="kpi"><div className="label">Open lot</div><div className="value">310 kg</div><div className="note">AJ-114 · 25% left</div></div>
      </div>

      <div className="panel">
        <h2>Products (live from the API)</h2>
        {loading ? (
          <div className="loading">Loading catalog…</div>
        ) : (
          <table>
            <thead><tr><th>Product</th><th>SKUs</th><th>State</th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.variants.map((v) => v.sku).filter(Boolean).join(', ') || '—'}</td>
                  <td><span className="badge">{p.is_published ? 'PUBLISHED' : 'DRAFT'}</span></td>
                </tr>
              ))}
              {products.length === 0 && <tr><td colSpan={3} className="loading">No products yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
