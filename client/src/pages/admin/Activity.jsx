import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Button, Card, EmptyState, Loaded, PageHeader, Pagination, Select, Table, Td, Th, fmtDateTime, useLoad } from '../../components/ui'

const groups = [
  ['', 'All activity'],
  ['Event.', 'Events'],
  ['Registration.', 'Registrations'],
  ['Attendance.', 'Attendance'],
  ['Certificates.', 'Certificates'],
  ['User.', 'Users'],
  ['Category.', 'Categories'],
  ['Report.', 'Reports'],
]

const tone = (action) =>
  action.endsWith('Rejected') || action.endsWith('Deleted') || action.endsWith('Cancelled')
    ? 'text-red-700 bg-red-50'
    : action.endsWith('Approved') || action.endsWith('Created') || action.endsWith('Issued')
      ? 'text-emerald-700 bg-emerald-50'
      : 'text-slate-700 bg-slate-100'

export default function Activity() {
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const state = useLoad(() => api('/admin/activity', { query: { action, page, pageSize: 30 } }), [action, page])

  return (
    <>
      <PageHeader
        title="Activity"
        subtitle="A live log of what's happening across EventFlow."
        actions={
          <Button variant="secondary" onClick={state.reload}>
            ↻ Refresh
          </Button>
        }
      />
      <Select
        className="mb-4 max-w-52"
        value={action}
        onChange={(e) => {
          setAction(e.target.value)
          setPage(1)
        }}
      >
        {groups.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Loaded state={state}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title="No activity yet" />
          ) : (
            <>
              <Card className="overflow-hidden">
                <Table
                  head={
                    <>
                      <Th>When</Th>
                      <Th>Action</Th>
                      <Th>Details</Th>
                      <Th>By</Th>
                    </>
                  }
                >
                  {data.items.map((a) => (
                    <tr key={a.id}>
                      <Td className="whitespace-nowrap text-slate-500">{fmtDateTime(a.createdAt)}</Td>
                      <Td>
                        <span className={`rounded-md px-2 py-0.5 font-mono text-xs ${tone(a.action)}`}>{a.action}</span>
                      </Td>
                      <Td className="text-slate-700">
                        {a.eventId ? (
                          <Link to={`/events/${a.eventId}`} className="hover:text-indigo-700 hover:underline">
                            {a.details}
                          </Link>
                        ) : (
                          a.details
                        )}
                      </Td>
                      <Td className="text-slate-600">{a.userName ?? 'System'}</Td>
                    </tr>
                  ))}
                </Table>
              </Card>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
            </>
          )
        }
      </Loaded>
    </>
  )
}
