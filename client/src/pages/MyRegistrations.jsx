import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, download } from '../api'
import { Badge, Button, Card, EmptyState, Loaded, PageHeader, fmtDate, fmtRange, useConfirm, useLoad, useToast } from '../components/ui'

const tabs = [
  ['upcoming', 'Upcoming'],
  ['past', 'Past'],
  ['cancelled', 'Cancelled'],
]

export default function MyRegistrations() {
  const state = useLoad(() => api('/registrations/mine'))
  const [tab, setTab] = useState('upcoming')
  const [busyId, setBusyId] = useState(null)
  const [confirmEl, confirm] = useConfirm()
  const toast = useToast()

  const act = async (id, fn, msg) => {
    setBusyId(id)
    try {
      await fn()
      if (msg) toast(msg)
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const bucket = (r) => (r.status === 'Cancelled' ? 'cancelled' : new Date(r.endDate) < new Date() ? 'past' : 'upcoming')

  return (
    <>
      {confirmEl}
      <PageHeader title="My registrations" subtitle="Your event history, cancellations and certificates." />
      <Loaded state={state}>
        {(regs) => {
          const list = regs.filter((r) => bucket(r) === tab)
          return (
            <>
              <div className="mb-4 flex gap-1 border-b border-slate-200">
                {tabs.map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTab(key)}
                    className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === key ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                  >
                    {label} <span className="ml-1 text-xs text-slate-400">{regs.filter((r) => bucket(r) === key).length}</span>
                  </button>
                ))}
              </div>
              {list.length === 0 ? (
                <EmptyState title={`No ${tab} registrations`}>
                  {tab === 'upcoming' && (
                    <Link to="/events" className="font-medium text-indigo-600 hover:underline">
                      Browse upcoming events →
                    </Link>
                  )}
                </EmptyState>
              ) : (
                <div className="space-y-3">
                  {list.map((r) => {
                    const started = new Date(r.startDate) <= new Date()
                    return (
                      <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                        <div>
                          <Link to={`/events/${r.eventId}`} className="font-semibold text-slate-900 hover:text-indigo-700">
                            {r.eventTitle}
                          </Link>
                          <p className="text-sm text-slate-500">
                            {fmtRange(r.startDate, r.endDate)} · {r.venue}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            <Badge>{r.status}</Badge>
                            {r.attended && <Badge tone="Attended">Attended</Badge>}
                            {r.eventStatus !== 'Approved' && <Badge>{`Event ${r.eventStatus.toLowerCase()}`}</Badge>}
                            <span className="text-xs text-slate-400">
                              {r.status === 'Cancelled' ? `Cancelled ${fmtDate(r.cancelledAt)}` : `Registered ${fmtDate(r.registeredAt)}`}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {r.certificateAvailable && (
                            <Button variant="success" size="sm" busy={busyId === r.id} onClick={() => act(r.id, () => download(`/registrations/${r.id}/certificate`, 'certificate.pdf'))}>
                              ⬇ Certificate
                            </Button>
                          )}
                          {r.status === 'Registered' && !started && (
                            <Button
                              variant="secondary"
                              size="sm"
                              busy={busyId === r.id}
                              onClick={async () => {
                                if (await confirm({ title: 'Cancel registration?', message: `Your seat at "${r.eventTitle}" will be released.`, confirmLabel: 'Cancel registration', danger: true }))
                                  act(r.id, () => api(`/registrations/${r.id}/cancel`, { method: 'POST' }), 'Registration cancelled')
                              }}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </Card>
                    )
                  })}
                </div>
              )}
            </>
          )
        }}
      </Loaded>
    </>
  )
}
