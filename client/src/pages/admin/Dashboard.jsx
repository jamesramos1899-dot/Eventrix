import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Badge, Card, Loaded, PageHeader, Table, Td, Th, fmtDate, useLoad } from '../../components/ui'

function Stat({ label, value, sub, to }) {
  const body = (
    <Card className="h-full p-5 transition hover:ring-indigo-300">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

/** Single-series horizontal bars, one hue, value labelled at the bar end. */
function HBars({ data, unit }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} className="group" title={`${d.label}: ${d.count} ${unit}`}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-slate-700">{d.label}</span>
            <span className="font-medium text-slate-900 tabular-nums">{d.count}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100">
            <div className="h-full rounded-r-[4px] rounded-l-full bg-indigo-500 transition-colors group-hover:bg-indigo-700" style={{ width: `${(d.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Single-series column chart with a hover tooltip. */
function Columns({ data, unit }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <div>
      <div className="relative flex h-44 items-end gap-2 border-b border-slate-200" onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => (
          <div
            key={d.label}
            className="relative flex h-full flex-1 cursor-default items-end justify-center"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            tabIndex={0}
            aria-label={`${d.label}: ${d.count} ${unit}`}
          >
            <div
              className={`w-full max-w-10 rounded-t-[4px] transition-colors ${hover === i ? 'bg-indigo-700' : 'bg-indigo-500'}`}
              style={{ height: `${Math.max(d.count ? 2 : 0, (d.count / max) * 100)}%` }}
            />
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-md bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow">
                <span className="font-semibold tabular-nums">{d.count}</span> {unit}
                <div className="text-slate-300">{d.label}</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-xs text-slate-500">
            {d.label.split(' ')[0]}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const state = useLoad(() => api('/admin/stats'))
  return (
    <>
      <PageHeader title="Dashboard" subtitle="An overview of users, events and participation." />
      <Loaded state={state}>
        {(s) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label="Users" value={s.totalUsers} sub={`${s.participants} participants · ${s.organizers} organizers`} to="/admin/users" />
              <Stat label="Events" value={s.totalEvents} sub={`${s.upcomingEvents} upcoming & published`} to="/admin/events" />
              <Stat label="Awaiting approval" value={s.pendingEvents} sub={s.pendingEvents ? 'Review now →' : 'All caught up'} to="/admin/events?status=Pending" />
              <Stat label="Active registrations" value={s.activeRegistrations} sub={`${s.totalRegistrations - s.activeRegistrations} cancelled`} />
              <Stat label="Attendance rate" value={`${s.attendanceRate}%`} sub="of registrants at events that have started" />
              <Stat label="Attendees" value={s.totalAttended} />
              <Stat label="Certificates issued" value={s.certificatesIssued} />
              <Stat label="Published events" value={s.approvedEvents} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-semibold text-slate-900">Registrations per month</h2>
                <p className="mb-4 text-xs text-slate-500">Last 6 months, by registration date</p>
                <Columns data={s.registrationsByMonth} unit="registrations" />
              </Card>
              <Card className="p-5">
                <h2 className="font-semibold text-slate-900">Events by category</h2>
                <p className="mb-4 text-xs text-slate-500">All statuses</p>
                <HBars data={s.eventsByCategory} unit="events" />
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="p-5">
                <h2 className="mb-4 font-semibold text-slate-900">Events by status</h2>
                <ul className="divide-y divide-slate-100">
                  {s.eventsByStatus.map((x) => (
                    <li key={x.label} className="flex items-center justify-between py-2">
                      <Badge>{x.label}</Badge>
                      <span className="font-medium text-slate-900 tabular-nums">{x.count}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="overflow-hidden lg:col-span-2">
                <div className="flex items-center justify-between p-5 pb-3">
                  <h2 className="font-semibold text-slate-900">Most registered events</h2>
                  <Link to="/admin/reports" className="text-sm text-indigo-600 hover:underline">
                    Full report →
                  </Link>
                </div>
                <Table
                  head={
                    <>
                      <Th>Event</Th>
                      <Th>Date</Th>
                      <Th className="text-right">Registered</Th>
                      <Th className="text-right">Fill</Th>
                    </>
                  }
                >
                  {s.topEvents.map((e) => (
                    <tr key={e.eventId}>
                      <Td>
                        <Link to={`/events/${e.eventId}`} className="font-medium text-slate-900 hover:text-indigo-700">
                          {e.title}
                        </Link>
                        <div className="text-xs text-slate-500">{e.category}</div>
                      </Td>
                      <Td className="whitespace-nowrap text-slate-600">{fmtDate(e.startDate)}</Td>
                      <Td className="text-right tabular-nums">
                        {e.registered} / {e.capacity}
                      </Td>
                      <Td className="text-right tabular-nums">{e.fillRate}%</Td>
                    </tr>
                  ))}
                </Table>
              </Card>
            </div>
          </div>
        )}
      </Loaded>
    </>
  )
}
