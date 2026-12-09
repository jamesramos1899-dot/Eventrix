import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, download } from '../../api'
import { Badge, Button, Card, EmptyState, Field, Input, Loaded, PageHeader, Table, Td, Th, fmtDate, useLoad, useToast } from '../../components/ui'

export default function Reports() {
  const toast = useToast()
  const [range, setRange] = useState({ from: '', to: '' })
  const [busy, setBusy] = useState(false)
  const state = useLoad(() => api('/admin/reports/events', { query: range }), [range.from, range.to])

  const exportCsv = async () => {
    setBusy(true)
    try {
      const qs = new URLSearchParams({ format: 'csv', ...Object.fromEntries(Object.entries(range).filter(([, v]) => v)) })
      await download(`/admin/reports/events?${qs}`, 'eventflow-report.csv')
      toast('Report downloaded')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Event reports"
        subtitle="Registration and attendance figures per event."
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              Print
            </Button>
            <Button busy={busy} onClick={exportCsv}>
              ⬇ Export CSV
            </Button>
          </>
        }
      />
      <Card className="mb-6 flex flex-wrap items-end gap-4 p-4 print:hidden">
        <Field label="Events starting from">
          <Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </Field>
        <Field label="to">
          <Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </Field>
        {(range.from || range.to) && (
          <Button variant="ghost" onClick={() => setRange({ from: '', to: '' })}>
            Clear
          </Button>
        )}
      </Card>
      <Loaded state={state}>
        {(rows) => {
          if (rows.length === 0) return <EmptyState title="No events in this range" />
          const sum = (k) => rows.reduce((s, r) => s + r[k], 0)
          const totals = { capacity: sum('capacity'), registered: sum('registered'), cancelled: sum('cancelled'), attended: sum('attended') }
          return (
            <Card className="overflow-hidden">
              <Table
                head={
                  <>
                    <Th>Event</Th>
                    <Th>Date</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Capacity</Th>
                    <Th className="text-right">Registered</Th>
                    <Th className="text-right">Cancelled</Th>
                    <Th className="text-right">Attended</Th>
                    <Th className="text-right">Fill</Th>
                    <Th className="text-right">Attendance</Th>
                  </>
                }
              >
                {rows.map((r) => (
                  <tr key={r.eventId}>
                    <Td>
                      <Link to={`/events/${r.eventId}`} className="font-medium text-slate-900 hover:text-indigo-700">
                        {r.title}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {r.category} · {r.organizer}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-slate-600">{fmtDate(r.startDate)}</Td>
                    <Td>
                      <Badge>{r.status}</Badge>
                    </Td>
                    <Td className="text-right tabular-nums">{r.capacity}</Td>
                    <Td className="text-right tabular-nums">{r.registered}</Td>
                    <Td className="text-right tabular-nums">{r.cancelled}</Td>
                    <Td className="text-right tabular-nums">{r.attended}</Td>
                    <Td className="text-right tabular-nums">{r.fillRate}%</Td>
                    <Td className="text-right tabular-nums">{r.attendanceRate}%</Td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <Td>Total ({rows.length} events)</Td>
                  <Td />
                  <Td />
                  <Td className="text-right tabular-nums">{totals.capacity}</Td>
                  <Td className="text-right tabular-nums">{totals.registered}</Td>
                  <Td className="text-right tabular-nums">{totals.cancelled}</Td>
                  <Td className="text-right tabular-nums">{totals.attended}</Td>
                  <Td className="text-right tabular-nums">{totals.capacity ? Math.round((totals.registered / totals.capacity) * 1000) / 10 : 0}%</Td>
                  <Td className="text-right tabular-nums">{totals.registered ? Math.round((totals.attended / totals.registered) * 1000) / 10 : 0}%</Td>
                </tr>
              </Table>
            </Card>
          )
        }}
      </Loaded>
    </>
  )
}
