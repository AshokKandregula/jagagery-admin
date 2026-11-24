import { type FormEvent, useState } from 'react'
import {
  AuthError,
  adjustInventory,
  createInventory,
  fetchBatches,
  fetchInventory,
  fetchProducts,
} from '../staffApi'
import { useResource } from '../useResource'

// InventoryItem is the only ProductVariant-to-Batch relationship. Operators create that
// allocation when packs exist, then adjust the same row as stock changes.
export function Inventory({ onAuthLost }: { onAuthLost: () => void }) {
  const inventory = useResource(fetchInventory, onAuthLost)
  const products = useResource(fetchProducts, onAuthLost)
  const batches = useResource(fetchBatches, onAuthLost)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [variant, setVariant] = useState('')
  const [batch, setBatch] = useState('')
  const [quantity, setQuantity] = useState('')
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  const variantOptions = (products.data ?? []).flatMap((product) => (
    product.variants
      .filter((item) => item.is_active)
      .map((item) => ({ ...item, productName: product.name }))
  ))
  const lotOptions = (batches.data ?? []).filter((item) => (
    item.status === 'OPEN' && !item.is_expired
  ))
  const error = inventory.error || products.error || batches.error
  const resourcesLoading = products.loading || batches.loading
  const canAllocate = Boolean(
    variant && batch && quantity !== '' && Number.isInteger(Number(quantity)) && Number(quantity) >= 0,
  )

  function handleError(err: unknown, fallback: string) {
    if (err instanceof AuthError) return onAuthLost()
    inventory.setError(err instanceof Error ? err.message : fallback)
  }

  async function allocate(event: FormEvent) {
    event.preventDefault()
    if (!canAllocate) return
    setCreating(true)
    inventory.setError('')
    try {
      await createInventory({
        variant: Number(variant), batch: Number(batch), quantity: Number(quantity),
      })
      setVariant('')
      setBatch('')
      setQuantity('')
      await inventory.reload()
    } catch (err) {
      handleError(err, 'Could not allocate stock.')
    } finally {
      setCreating(false)
    }
  }

  async function save(id: number) {
    const value = drafts[id]
    if (value === undefined) return
    setBusyId(id)
    inventory.setError('')
    try {
      const updated = await adjustInventory(id, Number(value))
      inventory.setData((previous) => (
        (previous ?? []).map((item) => item.id === updated.id ? updated : item)
      ))
      setDrafts((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
    } catch (err) {
      handleError(err, 'Could not adjust stock.')
    } finally {
      setBusyId(null)
    }
  }

  const items = inventory.data ?? []
  return (
    <>
      <div className="head">
        <div><h1>Inventory</h1><div className="sub">Allocate existing catalog variants to product-neutral lots</div></div>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      <form className="admin-panel allocation-form" onSubmit={allocate}>
        <div className="panel-head">
          <div><span className="admin-eyebrow">Stock receipt</span><h2>Create inventory allocation</h2></div>
        </div>
        <div className="allocation-fields">
          <label>
            Variant
            <select required disabled={creating || resourcesLoading} value={variant} onChange={(event) => setVariant(event.target.value)}>
              <option value="">Select an active catalog variant…</option>
              {variantOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.productName} · {item.sku || `${item.pack_size_grams}g ${item.form_display}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lot
            <select required disabled={creating || resourcesLoading} value={batch} onChange={(event) => setBatch(event.target.value)}>
              <option value="">Select an open, current lot…</option>
              {lotOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.batch_code} · made {item.manufactured_on}</option>
              ))}
            </select>
          </label>
          <label>
            Pack quantity
            <input required disabled={creating} type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
          <button className="admin-button" type="submit" disabled={creating || !canAllocate}>
            {creating ? 'Allocating…' : 'Allocate stock'}
          </button>
        </div>
        {!resourcesLoading && (!variantOptions.length || !lotOptions.length) && (
          <p className="muted allocation-hint">
            {!variantOptions.length ? 'Create an active catalog variant first. ' : ''}
            {!lotOptions.length ? 'Create an open, unexpired lot first.' : ''}
          </p>
        )}
      </form>

      <div className="panel inventory-list">
        {inventory.loading ? (
          <div className="loading">Loading inventory…</div>
        ) : items.length === 0 ? (
          <div className="loading">No stock allocations yet. Use the form above when packed stock arrives.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Product</th><th>Variant</th><th>Lot</th><th>Packs</th><th>Allocated</th><th>Sellability</th><th>Action</th></tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.sku || item.variant_label}</td>
                    <td>{item.batch_code}</td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`Quantity for ${item.variant_label}`}
                        className="qty"
                        value={drafts[item.id] ?? String(item.quantity)}
                        onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                      />
                    </td>
                    <td>{item.allocated_kg} kg</td>
                    <td>
                      <span className={`badge status-${item.is_sellable ? 'DELIVERED' : 'PENDING'}`}>
                        {item.is_sellable ? 'SELLABLE' : 'BLOCKED'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="action"
                        disabled={busyId === item.id || drafts[item.id] === undefined}
                        onClick={() => void save(item.id)}
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
