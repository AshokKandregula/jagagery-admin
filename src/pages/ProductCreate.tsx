import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AuthError,
  createProduct,
  type ProductVariantInput,
} from '../staffApi'
import { GST_RATE_MESSAGE, normaliseGstRate } from '../gstRate'

interface VariantDraft {
  sku: string
  form: string
  pack_size_grams: string
  price: string
  mrp: string
  is_sample: boolean
}

const blankVariant = (): VariantDraft => ({
  sku: '', form: '', pack_size_grams: '', price: '', mrp: '', is_sample: false,
})

const MAX_VARIANTS = 100
const MAX_PACK_SIZE_GRAMS = 2147483647
const MAX_MONEY = 999999.99

export function ProductCreate({ onAuthLost }: { onAuthLost: () => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [jaggeryType, setJaggeryType] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [gstRate, setGstRate] = useState('5')
  const [variants, setVariants] = useState<VariantDraft[]>([blankVariant()])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updateVariant(index: number, changes: Partial<VariantDraft>) {
    setError('')
    setVariants((current) => current.map((variant, row) => (
      row === index ? { ...variant, ...changes } : variant
    )))
  }

  function removeVariant(index: number) {
    setError('')
    setVariants((current) => current.filter((_, row) => row !== index))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const gstRatePayload = normaliseGstRate(gstRate)
    if (gstRatePayload === null) {
      setError(GST_RATE_MESSAGE)
      return
    }
    setBusy(true)
    setError('')
    const variantPayload: ProductVariantInput[] = variants.map((variant) => ({
      ...variant,
      pack_size_grams: Number(variant.pack_size_grams),
    }))
    try {
      await createProduct({
        name, jaggery_type: jaggeryType, subtitle, description, gst_rate: gstRatePayload, variants: variantPayload,
      })
      navigate('/products')
    } catch (caught) {
      if (caught instanceof AuthError) {
        onAuthLost()
        return
      }
      setError(caught instanceof Error ? caught.message : 'Could not save the product.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {busy ? (
        <span className="back-link" aria-disabled="true">← Products</span>
      ) : (
        <Link className="back-link" to="/products">← Products</Link>
      )}
      <div className="admin-head product-create-head">
        <div>
          <div className="admin-eyebrow">Catalog</div>
          <h1>Add product</h1>
          <p>Create the product and its catalog variants once. Inventory is allocated separately when stock arrives. It will stay a draft.</p>
        </div>
      </div>
      {error && <div className="error" role="alert">{error}</div>}

      <form className="product-form" onSubmit={save} onChange={() => setError('')}>
        <section className="admin-panel form-section" aria-labelledby="product-details-heading">
          <div className="panel-head">
            <div><div className="admin-eyebrow">Step 1</div><h2 id="product-details-heading">Product details</h2></div>
          </div>
          <div className="form-grid">
            <label>
              Product name
              <input required disabled={busy} maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label>
              Jaggery type
              <select required disabled={busy} value={jaggeryType} onChange={(event) => setJaggeryType(event.target.value)}>
                <option value="">Choose a type…</option>
                <option value="SUGARCANE">Sugarcane</option>
                <option value="PALM">Palm</option>
                <option value="COCONUT">Coconut</option>
              </select>
            </label>
            <label className="form-wide">
              Subtitle
              <input disabled={busy} maxLength={180} value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />
            </label>
            <label className="form-wide">
              Description
              <textarea disabled={busy} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            <label>
              GST rate (%)
              {/* No min/max here: the range is checked on submit so the operator sees the agreed message. */}
              <input
                type="number" step="any" disabled={busy} value={gstRate}
                onChange={(event) => setGstRate(event.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="admin-panel form-section" aria-labelledby="variants-heading">
          <div className="panel-head variant-section-head">
            <div><div className="admin-eyebrow">Step 2</div><h2 id="variants-heading">Catalog variants</h2></div>
            <button
              className="admin-button secondary" type="button"
              disabled={busy || variants.length >= MAX_VARIANTS}
              onClick={() => { setError(''); setVariants((current) => [...current, blankVariant()]) }}
            >Add another variant</button>
          </div>

          <div className="variant-list">
            {variants.map((variant, index) => (
              <fieldset disabled={busy} className="variant-card" key={index} aria-label={`Variant ${index + 1}`}>
                <legend>Variant {index + 1}</legend>
                <button
                  className="variant-remove" type="button"
                  aria-label={`Remove variant ${index + 1}`}
                  disabled={busy || variants.length === 1}
                  onClick={() => removeVariant(index)}
                >Remove</button>
                <div className="variant-grid">
                  <label>
                    SKU (optional)
                    <input
                      maxLength={30} value={variant.sku}
                      onChange={(event) => updateVariant(index, { sku: event.target.value })}
                    />
                  </label>
                  <label>
                    Form
                    <select
                      required value={variant.form}
                      onChange={(event) => updateVariant(index, { form: event.target.value })}
                    >
                      <option value="">Choose a form…</option>
                      <option value="BLOCK">Block</option>
                      <option value="CUBES">Cubes</option>
                      <option value="POWDER">Powder</option>
                      <option value="LIQUID">Liquid</option>
                    </select>
                  </label>
                  <label>
                    Pack size (grams)
                    <input
                      required type="number" min="1" max={MAX_PACK_SIZE_GRAMS} step="1" value={variant.pack_size_grams}
                      onChange={(event) => updateVariant(index, { pack_size_grams: event.target.value })}
                    />
                  </label>
                  <label>
                    Price
                    <input
                      required type="number" min="0.01" max={MAX_MONEY} step="0.01" value={variant.price}
                      onChange={(event) => updateVariant(index, { price: event.target.value })}
                    />
                  </label>
                  <label>
                    MRP
                    <input
                      required type="number" min="0.01" max={MAX_MONEY} step="0.01" value={variant.mrp}
                      onChange={(event) => updateVariant(index, { mrp: event.target.value })}
                    />
                  </label>
                  <label className="check-label">
                    <input
                      type="checkbox" checked={variant.is_sample}
                      onChange={(event) => updateVariant(index, { is_sample: event.target.checked })}
                    />
                    Sample pack
                  </label>
                </div>
              </fieldset>
            ))}
          </div>
        </section>

        <div className="form-actions">
          <button
            className="admin-button secondary" type="button" disabled={busy}
            onClick={() => navigate('/products')}
          >Cancel</button>
          <button className="admin-button" type="submit" disabled={busy}>
            {busy ? 'Saving draft…' : 'Save draft'}
          </button>
        </div>
      </form>
    </>
  )
}
