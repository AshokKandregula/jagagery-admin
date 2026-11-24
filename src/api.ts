// Admin API client. Reads the public catalog now; order/lot/compliance endpoints that
// need staff auth are stubbed until backend staff-auth lands (see README).

export interface Variant { id: number; sku: string | null; pack_size_grams: number; price: string }
export interface Product {
  id: number; name: string; is_published: boolean; variants: Variant[]
}

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch('/api/products/')
  if (!res.ok) throw new Error(`API ${res.status}`)
  return res.json()
}
