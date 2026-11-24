import { NavLink, Outlet } from 'react-router-dom'
import type { StaffUser } from './staffApi'

// Live routes today. The rest of the design's nav is shown but disabled until each
// screen (and its staff endpoints) lands — honest about what works vs. what's coming.
const LIVE = [
  { to: '/', label: 'Overview', end: true },
  { to: '/orders', label: 'Orders', end: false },
  { to: '/batches', label: 'Batches & lots', end: false },
  { to: '/products', label: 'Products', end: false },
  { to: '/inventory', label: 'Inventory', end: false },
  { to: '/discounts', label: 'Discounts', end: false },
  { to: '/compliance', label: 'Compliance', end: false },
]
const COMING = ['Wholesale']

export function Layout({ user, onSignOut }: { user: StaffUser | null; onSignOut: () => void }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">ANAKAPALLI</div>
        <nav>
          {LIVE.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
          {COMING.map((label) => (
            <span key={label} className="soon" title="Coming soon">{label}</span>
          ))}
        </nav>
        <button className="signout" onClick={onSignOut}>
          Sign out{user ? ` · ${user.username}` : ''}
        </button>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
