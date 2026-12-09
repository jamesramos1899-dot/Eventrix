import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '../auth'
import { Alert, Button, Card, Field, Input } from '../components/ui'

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '', role: 'Participant' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user.role)} replace />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) return setError('Passwords do not match.')
    setBusy(true)
    setError('')
    try {
      const u = await register({ fullName: form.fullName, email: form.email, password: form.password, role: form.role })
      navigate(homeFor(u.role), { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md pt-6">
      <h1 className="text-center text-2xl font-bold text-slate-900">Create your account</h1>
      <Card className="mt-6 p-6">
        <form onSubmit={submit} className="space-y-4">
          <Alert>{error}</Alert>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">I want to</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Participant', 'Join events'],
                ['Organizer', 'Organize events'],
              ].map(([role, label]) => (
                <label
                  key={role}
                  className={`cursor-pointer rounded-lg p-3 text-center text-sm ring-1 ${form.role === role ? 'bg-indigo-50 font-medium text-indigo-700 ring-2 ring-indigo-500' : 'ring-slate-300 hover:bg-slate-50'}`}
                >
                  <input type="radio" name="role" value={role} checked={form.role === role} onChange={set('role')} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Full name">
            <Input required minLength={2} value={form.fullName} onChange={set('fullName')} autoComplete="name" />
          </Field>
          <Field label="Email">
            <Input type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
          </Field>
          <Field label="Password" hint="At least 6 characters.">
            <Input type="password" required minLength={6} value={form.password} onChange={set('password')} autoComplete="new-password" />
          </Field>
          <Field label="Confirm password">
            <Input type="password" required value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          </Field>
          <Button type="submit" className="w-full" busy={busy}>
            Create account
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  )
}
