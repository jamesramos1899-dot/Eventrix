import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth, homeFor, useAuth } from './auth'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Register from './pages/Register'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import MyRegistrations from './pages/MyRegistrations'
import MyEvents from './pages/organizer/MyEvents'
import EventForm from './pages/organizer/EventForm'
import Participants from './pages/organizer/Participants'
import Dashboard from './pages/admin/Dashboard'
import AdminEvents from './pages/admin/AdminEvents'
import Users from './pages/admin/Users'
import Categories from './pages/admin/Categories'
import Activity from './pages/admin/Activity'
import Reports from './pages/admin/Reports'

function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner className="mt-24" />
  return <Navigate to={user ? homeFor(user.role) : '/events'} replace />
}

const manage = ['Organizer', 'Admin']

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:id" element={<EventDetail />} />

        <Route path="my-registrations" element={<RequireAuth roles={['Participant']}><MyRegistrations /></RequireAuth>} />

        <Route path="organizer" element={<RequireAuth roles={manage}><MyEvents /></RequireAuth>} />
        <Route path="organizer/events/new" element={<RequireAuth roles={manage}><EventForm /></RequireAuth>} />
        <Route path="organizer/events/:id/edit" element={<RequireAuth roles={manage}><EventForm /></RequireAuth>} />
        <Route path="organizer/events/:id/participants" element={<RequireAuth roles={manage}><Participants /></RequireAuth>} />

        <Route path="admin" element={<RequireAuth roles={['Admin']}><Dashboard /></RequireAuth>} />
        <Route path="admin/events" element={<RequireAuth roles={['Admin']}><AdminEvents /></RequireAuth>} />
        <Route path="admin/users" element={<RequireAuth roles={['Admin']}><Users /></RequireAuth>} />
        <Route path="admin/categories" element={<RequireAuth roles={['Admin']}><Categories /></RequireAuth>} />
        <Route path="admin/activity" element={<RequireAuth roles={['Admin']}><Activity /></RequireAuth>} />
        <Route path="admin/reports" element={<RequireAuth roles={['Admin']}><Reports /></RequireAuth>} />

        <Route path="*" element={<div className="py-24 text-center text-slate-500">Page not found.</div>} />
      </Route>
    </Routes>
  )
}
