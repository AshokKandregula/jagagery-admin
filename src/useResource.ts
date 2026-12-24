import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthError } from './staffApi'

// A tiny data-loading hook shared by every staff list screen. It handles the three
// states each screen repeats — loading, error, and "session lost" — so the pages only
// describe WHAT to load and how to render it.
//
// `loader` must be stable across renders (pass a module-level function like `fetchCoupons`,
// not an inline arrow), otherwise the effect would re-run forever. `onAuthLost` is kept in
// a ref so a fresh function identity from the parent doesn't retrigger the load.
export function useResource<T>(loader: () => Promise<T>, onAuthLost: () => void) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const onAuthLostRef = useRef(onAuthLost)
  onAuthLostRef.current = onAuthLost
  // Counts the loads, so a slow answer to an earlier question never replaces a newer one.
  const latest = useRef(0)

  const reload = useCallback(async () => {
    latest.current += 1
    const mine = latest.current
    setLoading(true)
    setError('')
    try {
      const loaded = await loader()
      if (mine === latest.current) setData(loaded)
    } catch (err) {
      if (mine !== latest.current) return
      if (err instanceof AuthError) return onAuthLostRef.current()
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      if (mine === latest.current) setLoading(false)
    }
  }, [loader])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, loading, error, reload, setData, setError }
}
