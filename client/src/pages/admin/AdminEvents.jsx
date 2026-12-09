import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import { Badge, Button, Card, EmptyState, Field, Input, Loaded, Modal, PageHeader, Pagination, Table, Td, Textarea, Th, fmtRange, useConfirm, useLoad, useToast } from '../../components/ui'

const statuses = ['Pending', 'Approved', 'Rejected', '']

export default function AdminEvents() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'Pending'
  const page = Number(params.get('page') ?? 1)
  const [search, setSearch] = useState('')
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const [rejecting, setRejecting] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)

  const state = useLoad(() => api('/admin/events', { query: { status, search, page, pageSize: 15 } }), [status, search, page])

  const review = async (e, approve, reviewNote) => {
    setBusy(e.id)
    try {
      await api(`/admin/events/${e.id}/review`, { method: 'POST', body: { approve, note: reviewNote || null } })
      toast(`"${e.title}" ${approve ? 'approved' : 'rejected'}`)
      setRejecting(null)
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async (e) => {
    if (!(await confirm({ title: 'Delete event?', message: `"${e.title}" and all its registrations will be permanently deleted.`, confirmLabel: 'Delete', danger: true }))) return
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
      <Modal
        open={!!rejecting}
        title={`Reject "${rejecting?.title}"`}
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>
              Go back
            </Button>
            <Button variant="danger" busy={busy === rejecting?.id} disabled={!note.trim()} onClick={() => review(rejecting, false, note)}>
              Reject event
            </Button>
          </>
        }
      >
        <Field label="Reason" hint="The organizer will see this note and can revise and resubmit the event.">
          <Textarea rows={3} autoFocus value={note} onChange={(ev) => setNote(ev.target.value)} />
        </Field>
      </Modal>

      <PageHeader title="Events" subtitle="Approve or reject submitted events and monitor all events." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {statuses.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setParams({ status: s })}
            className={`rounded-full px-3 py-1 text-sm ${status === s ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {s || 'All'}
          </button>
        ))}
        <Input type="search" placeholder="Search title or organizer…" className="ml-auto max-w-xs" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Loaded state={state}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title={status === 'Pending' ? 'No events awaiting approval' : 'No events found'} />
          ) : (
            <>
              <Card className="overflow-hidden">
                <Table
                  head={
                    <>
                      <Th>Event</Th>
                      <Th>Organizer</Th>
                      <Th>Date</Th>
                      <Th>Status</Th>
                      <Th>Seats</Th>
                      <Th className="text-right">Actions</Th>
                    </>
                  }
                >
                  {data.items.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <Td>
                        <Link to={`/events/${e.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                          {e.title}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {e.categoryName} · {e.venue}
                        </div>
                      </Td>
                      <Td className="text-slate-600">{e.organizerName}</Td>
                      <Td className="whitespace-nowrap text-slate-600">{fmtRange(e.startDate, e.endDate)}</Td>
                      <Td>
                        <Badge>{e.status}</Badge>
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">
                        {e.registeredCount} / {e.capacity}
                      </Td>
                      <Td className="text-right whitespace-nowrap">
                        <div className="flex justify-end gap-1">
                          {e.status !== 'Approved' && (
                            <Button size="sm" variant="success" busy={busy === e.id} onClick={() => review(e, true)}>
                              Approve
                            </Button>
                          )}
                          {e.status !== 'Rejected' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setNote('')
                                setRejecting(e)
                              }}
                            >
                              Reject
                            </Button>
                          )}
                          <Link to={`/organizer/events/${e.id}/participants`} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
                            Participants
                          </Link>
                          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => remove(e)}>
                            Delete
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </Table>
              </Card>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => setParams({ status, page: String(p) })} />
            </>
          )
        }
      </Loaded>
    </>
  )
}
