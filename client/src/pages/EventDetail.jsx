import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, download } from '../api'
import { useAuth } from '../auth'
import { Alert, Badge, Button, Card, Loaded, fmtDateTime, fmtRange, fmtTime, useConfirm, useLoad, useToast } from '../components/ui'

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const [busy, setBusy] = useState(false)
  const state = useLoad(() => api(`/events/${id}`), [id, user?.id])

  const run = async (fn, success) => {
    setBusy(true)
    try {
      await fn()
      if (success) toast(success)
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Loaded state={state}>
      {(e) => {
        const now = new Date()
        const started = new Date(e.startDate) <= now
        const left = e.capacity - e.registeredCount
        const mine = e.myRegistration
        const isRegistered = mine?.status === 'Registered'
        const canManage = user && (user.role === 'Admin' || (user.role === 'Organizer' && user.id === e.organizerId))

        let action = null
        if (!user) {
          action = (
            <Button className="w-full" onClick={() => navigate('/login', { state: { from: `/events/${id}` } })}>
              Log in to register
            </Button>
          )
        } else if (user.role === 'Participant' && e.status === 'Approved') {
          if (isRegistered) {
            action = (
              <div className="space-y-2">
                <Alert kind="info">✓ You're registered for this event.</Alert>
                {mine.certificateAvailable && (
                  <Button variant="success" className="w-full" busy={busy} onClick={() => run(() => download(`/registrations/${mine.id}/certificate`, 'certificate.pdf'))}>
                    Download certificate
                  </Button>
                )}
                {!started && (
                  <Button
                    variant="secondary"
                    className="w-full"
                    busy={busy}
                    onClick={async () => {
                      if (await confirm({ title: 'Cancel registration?', message: `Your seat at "${e.title}" will be released.`, confirmLabel: 'Cancel registration', danger: true }))
                        run(() => api(`/registrations/${mine.id}/cancel`, { method: 'POST' }), 'Registration cancelled')
                    }}
                  >
                    Cancel registration
                  </Button>
                )}
              </div>
            )
          } else if (started) action = <Alert kind="info">Registration is closed for this event.</Alert>
          else if (left <= 0) action = <Alert kind="info">This event is full.</Alert>
          else
            action = (
              <Button className="w-full" busy={busy} onClick={() => run(() => api(`/registrations/events/${id}`, { method: 'POST' }), "You're registered!")}>
                {mine ? 'Register again' : 'Register for this event'}
              </Button>
            )
        }

        return (
          <div className="grid gap-8 lg:grid-cols-3">
            {confirmEl}
            <div className="lg:col-span-2">
              <Link to="/events" className="text-sm text-indigo-600 hover:underline">
                ← All events
              </Link>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone="none">{e.categoryName}</Badge>
                {e.status !== 'Approved' && <Badge>{e.status}</Badge>}
                {new Date(e.endDate) < now && <Badge tone="Past">Past event</Badge>}
              </div>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{e.title}</h1>
              <p className="mt-1 text-slate-500">Organized by {e.organizerName}</p>
              {e.reviewNote && canManage && (
                <div className="mt-4">
                  <Alert kind={e.status === 'Rejected' ? 'error' : 'info'}>Reviewer note: {e.reviewNote}</Alert>
                </div>
              )}
              <div className="mt-6 whitespace-pre-line text-slate-700">{e.description}</div>

              <h2 className="mt-10 mb-3 text-lg font-semibold text-slate-900">Schedule</h2>
              {e.sessions.length === 0 ? (
                <p className="text-sm text-slate-500">The detailed schedule hasn't been published yet.</p>
              ) : (
                <ol className="relative border-l-2 border-indigo-100 pl-6">
                  {e.sessions.map((s) => (
                    <li key={s.id} className="relative mb-5 last:mb-0">
                      <span className="absolute top-1.5 -left-[31px] h-3 w-3 rounded-full bg-indigo-500 ring-4 ring-white" />
                      <p className="text-xs font-medium text-indigo-600">
                        {fmtTime(s.startTime)} – {fmtTime(s.endTime)}
                        {new Date(s.startTime).toDateString() !== new Date(e.startDate).toDateString() && ` · ${new Date(s.startTime).toLocaleDateString()}`}
                      </p>
                      <p className="font-medium text-slate-900">{s.title}</p>
                      {s.speaker && <p className="text-sm text-slate-500">{s.speaker}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <aside className="space-y-4">
              <Card className="space-y-4 p-5">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">When</p>
                  <p className="text-sm text-slate-800">{fmtRange(e.startDate, e.endDate)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Where</p>
                  <p className="text-sm text-slate-800">{e.venue}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Seats</p>
                  <p className="text-sm text-slate-800">
                    {Math.max(0, left)} of {e.capacity} available
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(100, (e.registeredCount / e.capacity) * 100)}%` }} />
                  </div>
                </div>
                {action}
              </Card>
              {canManage && (
                <Card className="space-y-2 p-5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Manage</p>
                  <Link to={`/organizer/events/${e.id}/participants`} className="block text-sm font-medium text-indigo-600 hover:underline">
                    Participants & attendance →
                  </Link>
                  <Link to={`/organizer/events/${e.id}/edit`} className="block text-sm font-medium text-indigo-600 hover:underline">
                    Edit event →
                  </Link>
                  <p className="pt-2 text-xs text-slate-400">Created {fmtDateTime(e.createdAt)}</p>
                </Card>
              )}
            </aside>
          </div>
        )
      }}
    </Loaded>
  )
}
