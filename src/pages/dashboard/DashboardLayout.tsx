import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LayoutDashboard, QrCode, Receipt, Store, Ticket, Users, UtensilsCrossed, LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Spinner } from '../../components/ui'

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/orders', label: 'Orders', icon: Receipt, end: false },
  { to: '/dashboard/menu', label: 'Menu', icon: UtensilsCrossed, end: false },
  { to: '/dashboard/offers', label: 'Offers', icon: Ticket, end: false },
  { to: '/dashboard/customers', label: 'Customers', icon: Users, end: false },
  { to: '/dashboard/qr', label: 'QR Codes', icon: QrCode, end: false },
  { to: '/dashboard/profile', label: 'Profile', icon: Store, end: false },
]

export default function DashboardLayout() {
  const { profile, restaurant, loading, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/signin', { replace: true })
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-night-950">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-night-950">
      <div className="mx-auto flex max-w-7xl">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-night-600 bg-night-900/60 p-5 md:flex">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 shadow-glow">
              <UtensilsCrossed size={20} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{restaurant?.name ?? 'Your restaurant'}</p>
              <p className="text-xs text-brand-200/40">{profile?.full_name}</p>
            </div>
          </div>
          <nav className="flex-1 space-y-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-600/20 text-brand-200 border border-brand-500/30'
                      : 'text-brand-100/60 hover:bg-night-700 hover:text-brand-100'
                  }`
                }
              >
                <Icon size={18} /> {label}
              </NavLink>
            ))}
          </nav>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-100/60 transition hover:bg-night-700 hover:text-red-300"
          >
            <LogOut size={18} /> Sign out
          </button>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-night-600 bg-night-950/90 px-4 py-3 backdrop-blur md:hidden">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-brand-800">
                <UtensilsCrossed size={16} className="text-white" />
              </div>
              <span className="truncate text-sm font-bold text-white">{restaurant?.name ?? 'Dashboard'}</span>
            </div>
            <button onClick={handleSignOut} className="text-brand-200/60 hover:text-red-300">
              <LogOut size={20} />
            </button>
          </header>

          <main className="p-4 pb-24 md:p-8">
            <Outlet />
          </main>

          <nav className="no-print fixed inset-x-0 bottom-0 z-10 flex border-t border-night-600 bg-night-900/95 backdrop-blur md:hidden">
            {navItems.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                    isActive ? 'text-brand-300' : 'text-brand-100/40'
                  }`
                }
              >
                <Icon size={20} /> {label.split(' ')[0]}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
