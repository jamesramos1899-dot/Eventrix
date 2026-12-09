import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { Badge, Button, Card, EmptyState, Loaded, PageHeader, Table, Td, Th, fmtRange, useConfirm, useLoad, useToast } from '../../components/ui'

export default function MyEvents() {
  const state = useLoad(() => api('/events/mine'))
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const [filter, setFilter] = useState('All')

  const remove = async (e) => {
    const ok = await confirm({
      title: 'Delete event?',
      message: `"${e.title}" and its ${e.registeredCount} registration(s) will be permanently deleted.`,
      confirmLabel: 'Delete event',
      danger: true,
    })
    if (!ok) return
    try {
      await api(`/events/${e.id}`, { method: 'DELETE' })
      toast('Event deleted')
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      {confirmEl}
      <PageHeader title="My events" subtitle="Events you organize. New events are reviewed by an administrator before they're published." actions={<Button onClick={() => navigate('/organizer/events/new')}>+ Create event</Button>} />
      <Loaded state={state}>
        {(events) => {
          const counts = events.reduce((acc, e) => ({ ...acc, [e.status]: (acc[e.status] ?? 0) + 1 }), {})
          const list = filter === 'All' ? events : events.filter((e) => e.status === filter)
          return (
            <>
              <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['Total events', events.length],
                  ['Awaiting approval', counts.Pending ?? 0],
                  ['Published', counts.Approved ?? 0],
                  ['Total registrations', events.reduce((s, e) => s + e.registeredCount, 0)],
                ].map(([label, value]) => (
                  <Card key={label} className="p-4">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
                  </Card>
                ))}
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {['All', 'Pending', 'Approved', 'Rejected'].map((s) => (
                  <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-3 py-1 text-sm ${filter === s ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>
                    {s}
                  </button>
                ))}
              </div>
              {list.length === 0 ? (
                <EmptyState title="No events here yet">
                  <Link to="/organizer/events/new" className="font-medium text-indigo-600 hover:underline">
                    Create your first event →
                  </Link>
                </EmptyState>
              ) : (
                <Card className="overflow-hidden">
                  <Table
                    head={
                      <>
                        <Th>Event</Th>
                        <Th>Date</Th>
                        <Th>Status</Th>
                        <Th>Registered</Th>
                        <Th className="text-right">Actions</Th>
                      </>
                    }
                  >
                    {list.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50">
                        <Td>
                          <Link to={`/events/${e.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                            {e.title}
                          </Link>
                          <div className="text-xs text-slate-500">
                            {e.categoryName} · {e.venue}
                          </div>
                        </Td>
                        <Td className="whitespace-nowrap text-slate-600">{fmtRange(e.startDate, e.endDate)}</Td>
                        <Td>
                          <Badge>{e.status}</Badge>
                        </Td>
                        <Td className="whitespace-nowrap">
                          {e.registeredCount} / {e.capacity}
                        </Td>
                        <Td className="text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="secondary" onClick={() => navigate(`/organizer/events/${e.id}/participants`)}>
                              Participants
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => navigate(`/organizer/events/${e.id}/edit`)}>
                              Edit
                            </Button>
                            <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => remove(e)}>
                              Delete
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </Table>
                </Card>
              )}
            </>
          )
        }}
      </Loaded>
    </>
  )
}
