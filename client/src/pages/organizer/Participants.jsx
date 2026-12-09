import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, download } from '../../api'
import { Alert, Badge, Button, Card, EmptyState, Input, Loaded, PageHeader, Spinner, Table, Td, Th, fmtDateTime, fmtRange, useConfirm, useLoad, useToast } from '../../components/ui'

export default function Participants() {
  const { id } = useParams()
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const event = useLoad(() => api(`/events/${id}`), [id])
  const people = useLoad(() => api(`/events/${id}/participants`), [id])
  const [selected, setSelected] = useState(new Set())
  const [search, setSearch] = useState('')
  const [showCancelled, setShowCancelled] = useState(false)
  const [busy, setBusy] = useState(null)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (people.data ?? []).filter(
      (p) => (showCancelled || p.status === 'Registered') && (!q || p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)),
    )
  }, [people.data, search, showCancelled])

  const active = (people.data ?? []).filter((p) => p.status === 'Registered')
  const attended = active.filter((p) => p.attended).length
  const pendingCerts = active.filter((p) => p.attended && !p.certificateCode).length
  const selectable = visible.filter((p) => p.status === 'Registered')
  const allSelected = selectable.length > 0 && selectable.every((p) => selected.has(p.registrationId))

  const run = async (key, fn, msg) => {
    setBusy(key)
    try {
      const res = await fn()
      toast(typeof msg === 'function' ? msg(res) : msg)
      people.reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const toggle = (rid) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(rid)) n.delete(rid)
      else n.add(rid)
      return n
    })

  const markOne = (p, value) =>
    run(`row-${p.registrationId}`, () => api(`/events/${id}/participants/${p.registrationId}/attendance`, { method: 'PUT', body: { attended: value } }), `${p.fullName} marked ${value ? 'present' : 'absent'}`)

  const markBulk = (value) =>
    run(
      'bulk',
      async () => {
        const r = await api(`/events/${id}/attendance`, { method: 'POST', body: { registrationIds: [...selected], attended: value } })
        setSelected(new Set())
        return r
      },
      (r) => `${r.updated} participant(s) marked ${value ? 'present' : 'absent'}`,
    )

  const issue = async () => {
    if (!(await confirm({ title: 'Generate certificates?', message: `Participation certificates will be issued to ${pendingCerts} attendee(s). They can then download them from their registrations page.`, confirmLabel: 'Generate' })))
      return
    run('certs', () => api(`/events/${id}/certificates`, { method: 'POST' }), (r) => `${r.issued} certificate(s) issued`)
  }

  if (event.loading && !event.data) return <Spinner />
  if (event.error) return <Alert>{event.error.message}</Alert>
  const e = event.data

  return (
    <>
      {confirmEl}
      <Link to="/organizer" className="text-sm text-indigo-600 hover:underline">
        ← My events
      </Link>
      <PageHeader
        title={e.title}
        subtitle={`${fmtRange(e.startDate, e.endDate)} · ${e.venue}`}
        actions={
          <>
            <Button variant="secondary" busy={busy === 'csv'} onClick={() => run('csv', () => download(`/events/${id}/participants/export`, 'participants.csv'), 'Participant list downloaded')}>
              ⬇ Export CSV
            </Button>
            <Button variant="success" busy={busy === 'certs'} disabled={pendingCerts === 0 || e.status !== 'Approved'} onClick={issue} title={pendingCerts === 0 ? 'Mark attendance first' : undefined}>
              Generate certificates{pendingCerts > 0 && ` (${pendingCerts})`}
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ['Registered', `${active.length} / ${e.capacity}`],
          ['Attended', attended],
          ['Attendance rate', active.length ? `${Math.round((attended / active.length) * 100)}%` : '—'],
          ['Certificates issued', active.filter((p) => p.certificateCode).length],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <Input type="search" placeholder="Search name or email…" className="max-w-xs" value={search} onChange={(ev) => setSearch(ev.target.value)} />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" className="accent-indigo-600" checked={showCancelled} onChange={(ev) => setShowCancelled(ev.target.checked)} />
            Show cancelled
          </label>
          {selected.size > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-sm text-slate-500">{selected.size} selected</span>
              <Button size="sm" busy={busy === 'bulk'} onClick={() => markBulk(true)}>
                Mark present
              </Button>
              <Button size="sm" variant="secondary" busy={busy === 'bulk'} onClick={() => markBulk(false)}>
                Mark absent
              </Button>
            </div>
          )}
        </div>
        <Loaded state={people}>
          {() =>
            visible.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No participants yet">Registrations will appear here as people sign up.</EmptyState>
              </div>
            ) : (
              <Table
                head={
                  <>
                    <Th className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        className="accent-indigo-600"
                        checked={allSelected}
                        onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((p) => p.registrationId)))}
                      />
                    </Th>
                    <Th>Participant</Th>
                    <Th>Registered</Th>
                    <Th>Status</Th>
                    <Th>Attendance</Th>
                    <Th>Certificate</Th>
                  </>
                }
              >
                {visible.map((p) => (
                  <tr key={p.registrationId} className={p.status === 'Cancelled' ? 'opacity-60' : 'hover:bg-slate-50'}>
                    <Td>
                      {p.status === 'Registered' && (
                        <input type="checkbox" aria-label={`Select ${p.fullName}`} className="accent-indigo-600" checked={selected.has(p.registrationId)} onChange={() => toggle(p.registrationId)} />
                      )}
                    </Td>
                    <Td>
                      <div className="font-medium text-slate-900">{p.fullName}</div>
                      <div className="text-xs text-slate-500">{p.email}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-slate-600">{fmtDateTime(p.registeredAt)}</Td>
                    <Td>
                      <Badge>{p.status}</Badge>
                    </Td>
                    <Td>
                      {p.status === 'Registered' && (
                        <div className="inline-flex overflow-hidden rounded-lg ring-1 ring-slate-300" role="group" aria-label={`Attendance for ${p.fullName}`}>
                          <button
                            disabled={busy === `row-${p.registrationId}`}
                            onClick={() => !p.attended && markOne(p, true)}
                            className={`px-3 py-1 text-xs font-medium ${p.attended ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                            aria-pressed={p.attended}
                          >
                            Present
                          </button>
                          <button
                            disabled={busy === `row-${p.registrationId}`}
                            onClick={() => p.attended && markOne(p, false)}
                            className={`border-l border-slate-300 px-3 py-1 text-xs font-medium ${!p.attended ? 'bg-slate-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                            aria-pressed={!p.attended}
                          >
                            Absent
                          </button>
                        </div>
                      )}
                    </Td>
                    <Td>
                      {p.certificateCode ? (
                        <button
                          className="text-xs font-medium text-indigo-600 hover:underline"
                          onClick={() => run(`cert-${p.registrationId}`, () => download(`/registrations/${p.registrationId}/certificate`, 'certificate.pdf'), 'Certificate downloaded')}
                        >
                          ⬇ {p.certificateCode}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </Loaded>
      </Card>
    </>
  )
}
