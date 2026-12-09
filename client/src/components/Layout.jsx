import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

const navByRole = {
  Participant: [
    ['/events', 'Browse Events'],
    ['/my-registrations', 'My Registrations'],
  ],
  Organizer: [
    ['/organizer', 'My Events'],
    ['/organizer/events/new', 'Create Event'],
    ['/events', 'Browse'],
  ],
  Admin: [
    ['/admin', 'Dashboard'],
    ['/admin/events', 'Events'],
    ['/admin/users', 'Users'],
    ['/admin/categories', 'Categories'],
    ['/admin/activity', 'Activity'],
    ['/admin/reports', 'Reports'],
  ],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const links = user ? navByRole[user.role] : [['/events', 'Browse Events']]

  const linkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm text-white">EF</span>
            EventFlow
          </Link>
          <nav className="hidden flex-1 gap-1 md:flex">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/admin' || to === '/organizer'} className={linkClass}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <div className="text-right leading-tight">
                  <div className="text-sm font-medium text-slate-900">{user.fullName}</div>
                  <div className="text-xs text-slate-500">{user.role}</div>
                </div>
                <button
                  onClick={() => {
                    logout()
                    navigate('/login')
                  }}
                  className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Log in
                </NavLink>
                <Link to="/register" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  Sign up
                </Link>
              </>
            )}
          </div>
          <button className="ml-auto rounded-md p-2 text-slate-600 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            ☰
          </button>
        </div>
        {open && (
          <nav className="flex flex-col gap-1 border-t border-slate-100 px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end className={linkClass}>
                {label}
              </NavLink>
            ))}
            {user ? (
              <button
                className="rounded-md px-3 py-2 text-left text-sm text-slate-600"
                onClick={() => {
                  logout()
                  navigate('/login')
                }}
              >
                Log out ({user.fullName})
              </button>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Log in
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Sign up
                </NavLink>
              </>
            )}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">EventFlow · Event Registration & Management System</footer>
    </div>
  )
}
