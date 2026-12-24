import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Login } from './components/Login'
import { LayoutRevamp } from './LayoutRevamp'
import { Batches } from './pages/Batches'
import { Compliance } from './pages/Compliance'
import { CustomerDetail } from './pages/CustomerDetail'
import { Customers } from './pages/Customers'
import { Discounts } from './pages/Discounts'
import { Inventory } from './pages/Inventory'
import { LotRecord } from './pages/LotRecord'
import { OrderDetail } from './pages/OrderDetail'
import { Orders } from './pages/Orders'
import { OverviewRevamp } from './pages/OverviewRevamp'
import { Products } from './pages/Products'
import { ProductCreate } from './pages/ProductCreate'
import { Sales } from './pages/Sales'
import { Wholesale } from './pages/Wholesale'
import { clearToken, getToken, type StaffUser } from './staffApi'

export function AppRevamp() {
  const [authed, setAuthed] = useState(() => !!getToken()), [user, setUser] = useState<StaffUser | null>(null)
  const signOut = () => { clearToken(); setUser(null); setAuthed(false) }
  if (!authed) return <Login onAuthed={(value) => { setUser(value); setAuthed(true) }} />
  return <BrowserRouter><Routes><Route element={<LayoutRevamp user={user} onSignOut={signOut} />}><Route index element={<OverviewRevamp onAuthLost={signOut} />} /><Route path="sales" element={<Sales onAuthLost={signOut} />} /><Route path="orders" element={<Orders onAuthLost={signOut} />} /><Route path="orders/:id" element={<OrderDetail onAuthLost={signOut} />} /><Route path="customers" element={<Customers onAuthLost={signOut} />} /><Route path="customers/:id" element={<CustomerDetail onAuthLost={signOut} />} /><Route path="batches" element={<Batches onAuthLost={signOut} />} /><Route path="batches/:id" element={<LotRecord onAuthLost={signOut} />} /><Route path="products" element={<Products onAuthLost={signOut} />} /><Route path="products/new" element={<ProductCreate onAuthLost={signOut} />} /><Route path="inventory" element={<Inventory onAuthLost={signOut} />} /><Route path="wholesale" element={<Wholesale onAuthLost={signOut} />} /><Route path="discounts" element={<Discounts onAuthLost={signOut} />} /><Route path="compliance" element={<Compliance onAuthLost={signOut} />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes></BrowserRouter>
}
