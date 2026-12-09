import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '../auth'
import { Alert, Button, Card, Field, Input } from '../components/ui'

const demo = [
  ['Participant', 'participant@eventflow.local'],
  ['Organizer', 'organizer@eventflow.local'],
  ['Admin', 'admin@eventflow.local'],
]

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user.role)} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const u = await login(form.email, form.password)
      navigate(location.state?.from ?? homeFor(u.role), { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md pt-6">
      <h1 className="text-center text-2xl font-bold text-slate-900">Welcome back</h1>
      <p className="mt-1 text-center text-sm text-slate-500">Log in to manage your events and registrations.</p>
      <Card className="mt-6 p-6">
        <form onSubmit={submit} className="space-y-4">
          <Alert>{error}</Alert>
          <Field label="Email">
            <Input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Password">
            <Input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Button type="submit" className="w-full" busy={busy}>
            Log in
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          No account?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline">
            Sign up
          </Link>
        </p>
      </Card>
      {import.meta.env.DEV && (
        <div className="mt-4 rounded-lg bg-slate-100 p-4 text-xs text-slate-600">
          <p className="mb-2 font-semibold">Demo accounts (password: Password123!)</p>
          <div className="flex flex-wrap gap-2">
            {demo.map(([role, email]) => (
              <button key={role} className="rounded-md bg-white px-2 py-1 ring-1 ring-slate-200 hover:ring-indigo-400" onClick={() => setForm({ email, password: 'Password123!' })}>
                {role}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
