import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { StaffUser } from './staffApi'

const NAV = [{ to: '/', label: 'Overview', mark: 'O', end: true }, { to: '/sales', label: 'Sales', mark: '₹' }, { to: '/orders', label: 'Orders', mark: '↗' }, { to: '/customers', label: 'Customers', mark: 'Cu' }, { to: '/batches', label: 'Batches & lots', mark: 'B' }, { to: '/products', label: 'Products', mark: 'P' }, { to: '/inventory', label: 'Inventory', mark: 'I' }, { to: '/wholesale', label: 'Wholesale', mark: 'W' }, { to: '/discounts', label: 'Discounts', mark: '%' }, { to: '/compliance', label: 'Compliance', mark: 'C' }]

export function LayoutRevamp({ user, onSignOut }: { user: StaffUser | null; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  return <div className="shell"><aside className={`side ${open ? 'open' : ''}`}><div className="brand"><span>VAJ</span><div>Verified Anakapalli<small>Mill console</small></div></div><nav>{NAV.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => isActive ? 'active' : ''} onClick={() => setOpen(false)}><i>{item.mark}</i>{item.label}</NavLink>)}</nav><button className="signout" onClick={onSignOut}><span className="staff-avatar">{(user?.first_name || user?.username || 'M')[0].toUpperCase()}</span><span><strong>{user?.first_name || user?.username || 'Mill Lead'}</strong><small>Mill Lead · Sign out</small></span></button></aside><button className="admin-menu" aria-expanded={open} onClick={() => setOpen(!open)}>☰ Menu</button><main className="main"><Outlet /></main></div>
}
