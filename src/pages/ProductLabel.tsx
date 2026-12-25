import { useCallback, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AuthError, fetchProduct, fetchProductLabel, saveProductLabel,
  type OrganicCertificate, type ProductLabelFacts,
} from '../staffApi'
import { useResource } from '../useResource'

const NO_CERTIFICATE: OrganicCertificate = { number: '', certifier: '', valid_until_on: '' }

/** What the packet of one product says, entered by staff and shown in the shop. */
export function ProductLabel({ onAuthLost }: { onAuthLost: () => void }) {
  const { id } = useParams()
  const productId = Number(id)
  const loader = useCallback(async () => {
    const [product, label] = await Promise.all([fetchProduct(productId), fetchProductLabel(productId)])
    return { product, label }
  }, [productId])
  const { data, loading, error, reload } = useResource(loader, onAuthLost)

  return (
    <>
      <Link className="back-link" to="/products">← Products</Link>
      <div className="admin-head">
        <div>
          <div className="admin-eyebrow">Label facts</div>
          <h1>{data ? data.product.name : 'Product'}</h1>
          <p>Copy these from the packet. The shop shows a fact left empty as “Not given yet”.</p>
        </div>
      </div>
      {loading && <div className="loading" role="status">Loading label facts…</div>}
      {error && (
        <>
          <div className="error" role="alert">{error}</div>
          <button className="admin-button" type="button" onClick={() => void reload()}>Try again</button>
        </>
      )}
      {!loading && data && <LabelForm productId={productId} saved={data.label} onAuthLost={onAuthLost} />}
    </>
  )
}

interface LabelFormProps {
  productId: number
  saved: ProductLabelFacts
  onAuthLost: () => void
}

function LabelForm({ productId, saved, onAuthLost }: LabelFormProps) {
  const [country, setCountry] = useState(saved.country_of_origin)
  const [certificate, setCertificate] = useState(saved.organic_certificate)
  const [stored, setStored] = useState(saved.organic_certificate)
  const [problem, setProblem] = useState(saved.problem)
  const [error, setError] = useState('')
  const [isSaved, setIsSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setIsSaved(false)
    try {
      const answer = await saveProductLabel(productId, {
        country_of_origin: country, organic_certificate: certificate,
      })
      setCountry(answer.country_of_origin)
      setCertificate(answer.organic_certificate)
      setStored(answer.organic_certificate)
      setProblem(answer.problem)
      setIsSaved(true)
    } catch (err) {
      if (err instanceof AuthError) return onAuthLost()
      setError(err instanceof Error ? err.message : 'Could not save the label facts.')
    } finally {
      setBusy(false)
    }
  }

  const isRemoving = stored !== null && certificate === null
  const setCertificateField = (field: keyof OrganicCertificate, value: string) => {
    setCertificate({ ...(certificate ?? NO_CERTIFICATE), [field]: value })
  }

  return (
    <form className="product-form" onSubmit={(event) => void save(event)} onChange={() => setIsSaved(false)}>
      {(error || problem) && <div className="error" role="alert">{error || problem}</div>}
      <section className="admin-panel form-section" aria-label="Label facts">
        <div className="form-grid">
          <label>
            Country of origin
            <input maxLength={60} disabled={busy} value={country} onChange={(event) => setCountry(event.target.value)} />
          </label>
          <label className="check-label form-wide">
            <input
              type="checkbox" disabled={busy} checked={certificate !== null}
              onChange={(event) => setCertificate(event.target.checked ? stored ?? NO_CERTIFICATE : null)}
            />
            This product has an organic certificate
          </label>
          {certificate && (
            <>
              <label>
                Certificate number
                <input
                  required maxLength={60} disabled={busy} value={certificate.number}
                  onChange={(event) => setCertificateField('number', event.target.value)}
                />
              </label>
              <label>
                Certified by
                <input
                  required maxLength={160} disabled={busy} value={certificate.certifier}
                  onChange={(event) => setCertificateField('certifier', event.target.value)}
                />
              </label>
              <label>
                Last valid day
                <input
                  required type="date" disabled={busy} value={certificate.valid_until_on}
                  onChange={(event) => setCertificateField('valid_until_on', event.target.value)}
                />
              </label>
            </>
          )}
        </div>
      </section>
      <div className="form-actions">
        {isRemoving && <span>Without it the shop may not call this product organic.</span>}
        {isSaved && <span role="status">Saved.</span>}
        <button className="admin-button" type="submit" disabled={busy}>
          {busy ? 'Saving…' : isRemoving ? 'Save and remove the certificate' : 'Save label facts'}
        </button>
      </div>
    </form>
  )
}
