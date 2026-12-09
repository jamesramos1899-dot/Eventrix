import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Textarea, fromLocalInput, toLocalInput, useLoad, useToast } from '../../components/ui'

const emptySession = () => ({ key: Math.random(), title: '', speaker: '', startTime: '', endTime: '' })

export default function EventForm() {
  const { id } = useParams()
  const isEdit = !!id
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const categories = useLoad(() => api('/categories'))
  const [form, setForm] = useState(null)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isEdit) {
      setForm({ title: '', description: '', venue: '', startDate: '', endDate: '', capacity: 50, categoryId: '', sessions: [] })
      return
    }
    api(`/events/${id}`)
      .then((e) => {
        setStatus({ status: e.status, note: e.reviewNote })
        setForm({
          title: e.title,
          description: e.description,
          venue: e.venue,
          startDate: toLocalInput(e.startDate),
          endDate: toLocalInput(e.endDate),
          capacity: e.capacity,
          categoryId: String(e.categoryId),
          sessions: e.sessions.map((s) => ({ key: s.id, title: s.title, speaker: s.speaker ?? '', startTime: toLocalInput(s.startTime), endTime: toLocalInput(s.endTime) })),
        })
      })
      .catch((err) => setError(err.message))
  }, [id, isEdit])

  if (!form) return error ? <Alert>{error}</Alert> : <Spinner />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const setSession = (i, k, v) => setForm({ ...form, sessions: form.sessions.map((s, j) => (j === i ? { ...s, [k]: v } : s)) })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.endDate <= form.startDate) return setError('End date must be after the start date.')
    setBusy(true)
    const body = {
      title: form.title,
      description: form.description,
      venue: form.venue,
      startDate: fromLocalInput(form.startDate),
      endDate: fromLocalInput(form.endDate),
      capacity: Number(form.capacity),
      categoryId: Number(form.categoryId),
      sessions: form.sessions.map((s) => ({ title: s.title, speaker: s.speaker || null, startTime: fromLocalInput(s.startTime), endTime: fromLocalInput(s.endTime) })),
    }
    try {
      const saved = await api(isEdit ? `/events/${id}` : '/events', { method: isEdit ? 'PUT' : 'POST', body })
      toast(isEdit ? 'Event updated' : saved.status === 'Pending' ? 'Event submitted for approval' : 'Event published')
      navigate(user.role === 'Admin' ? `/events/${saved.id}` : '/organizer')
    } catch (err) {
      setError(err.message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/organizer" className="text-sm text-indigo-600 hover:underline">
        ← My events
      </Link>
      <PageHeader title={isEdit ? 'Edit event' : 'Create event'} subtitle={!isEdit && user.role !== 'Admin' ? 'Your event will be visible to participants once an administrator approves it.' : undefined} />
      {status?.status === 'Rejected' && (
        <div className="mb-4">
          <Alert>
            This event was rejected{status.note ? `: ${status.note}` : '.'} Saving your changes will resubmit it for approval.
          </Alert>
        </div>
      )}
      <form onSubmit={submit} className="space-y-6">
        <Alert>{error}</Alert>
        <Card className="grid gap-4 p-6 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2">
            <Input required minLength={3} maxLength={200} value={form.title} onChange={set('title')} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea required rows={5} value={form.description} onChange={set('description')} />
          </Field>
          <Field label="Category">
            <Select required value={form.categoryId} onChange={set('categoryId')}>
              <option value="">Select…</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Venue">
            <Input required maxLength={200} value={form.venue} onChange={set('venue')} />
          </Field>
          <Field label="Starts">
            <Input type="datetime-local" required value={form.startDate} onChange={set('startDate')} />
          </Field>
          <Field label="Ends">
            <Input type="datetime-local" required min={form.startDate} value={form.endDate} onChange={set('endDate')} />
          </Field>
          <Field label="Participant limit" hint="Registration closes automatically once this many people sign up.">
            <Input type="number" required min={1} max={100000} value={form.capacity} onChange={set('capacity')} />
          </Field>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Schedule</h2>
              <p className="text-sm text-slate-500">Optional agenda items shown on the event page.</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setForm({ ...form, sessions: [...form.sessions, { ...emptySession(), startTime: form.sessions.at(-1)?.endTime || form.startDate, endTime: '' }] })}
            >
              + Add item
            </Button>
          </div>
          {form.sessions.length === 0 && <p className="text-sm text-slate-400">No schedule items.</p>}
          <div className="space-y-3">
            {form.sessions.map((s, i) => (
              <div key={s.key} className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-12">
                <Input className="sm:col-span-4" placeholder="Title" required value={s.title} onChange={(e) => setSession(i, 'title', e.target.value)} />
                <Input className="sm:col-span-3" placeholder="Speaker (optional)" value={s.speaker} onChange={(e) => setSession(i, 'speaker', e.target.value)} />
                <Input className="sm:col-span-2" type="datetime-local" required aria-label="Start" value={s.startTime} onChange={(e) => setSession(i, 'startTime', e.target.value)} />
                <Input className="sm:col-span-2" type="datetime-local" required aria-label="End" value={s.endTime} onChange={(e) => setSession(i, 'endTime', e.target.value)} />
                <Button variant="ghost" size="sm" className="text-red-600 sm:col-span-1" aria-label="Remove item" onClick={() => setForm({ ...form, sessions: form.sessions.filter((_, j) => j !== i) })}>
                  ✕
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {isEdit ? 'Save changes' : user.role === 'Admin' ? 'Publish event' : 'Submit for approval'}
          </Button>
        </div>
      </form>
    </div>
  )
}
