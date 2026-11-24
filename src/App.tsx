import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Login } from './components/Login'
import { Layout } from './Layout'
import { Overview } from './pages/Overview'
import { Orders } from './pages/Orders'
import { OrderDetail } from './pages/OrderDetail'
import { Products } from './pages/Products'
import { Batches } from './pages/Batches'
import { Inventory } from './pages/Inventory'
import { Compliance } from './pages/Compliance'
import { Discounts } from './pages/Discounts'
import { clearToken, getToken, type StaffUser } from './staffApi'

// Top-level gate: no token -> show the sign-in screen; otherwise show the routed console.
// `signOut` is passed down so a page that hits a 401/403 (expired token) can bounce the
// user back to sign-in cleanly.
export function App() {
  const [authed, setAuthed] = useState<boolean>(() => !!getToken())
  const [user, setUser] = useState<StaffUser | null>(null)

  function handleAuthed(u: StaffUser) {
    setUser(u)
    setAuthed(true)
  }

  function signOut() {
    clearToken()
    setUser(null)
    setAuthed(false)
  }

  if (!authed) return <Login onAuthed={handleAuthed} />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout user={user} onSignOut={signOut} />}>
          <Route index element={<Overview />} />
          <Route path="orders" element={<Orders onAuthLost={signOut} />} />
          <Route path="orders/:id" element={<OrderDetail onAuthLost={signOut} />} />
          <Route path="products" element={<Products onAuthLost={signOut} />} />
          <Route path="batches" element={<Batches onAuthLost={signOut} />} />
          <Route path="inventory" element={<Inventory onAuthLost={signOut} />} />
          <Route path="compliance" element={<Compliance onAuthLost={signOut} />} />
          <Route path="discounts" element={<Discounts onAuthLost={signOut} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
