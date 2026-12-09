import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { Badge, Card, EmptyState, Field, Input, Loaded, PageHeader, Pagination, Select, fmtRange, useLoad } from '../components/ui'

export function EventCard({ e }) {
  const left = e.capacity - e.registeredCount
  const pct = Math.min(100, Math.round((e.registeredCount / e.capacity) * 100))
  return (
    <Link to={`/events/${e.id}`} className="group">
      <Card className="flex h-full flex-col p-5 transition group-hover:shadow-md group-hover:ring-indigo-300">
        <div className="flex items-start justify-between gap-2">
          <Badge tone="none">{e.categoryName}</Badge>
          {left <= 0 ? <Badge tone="Full">Full</Badge> : left <= 5 ? <Badge tone="Pending">{left} seats left</Badge> : null}
        </div>
        <h3 className="mt-3 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">{e.title}</h3>
        <p className="mt-1 text-sm text-slate-500">{fmtRange(e.startDate, e.endDate)}</p>
        <p className="text-sm text-slate-500">📍 {e.venue}</p>
        <div className="mt-auto pt-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>
              {e.registeredCount} / {e.capacity} registered
            </span>
            <span>by {e.organizerName}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </Card>
    </Link>
  )
}

export default function Events() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const categories = useLoad(() => api('/categories'))

  const filters = {
    search: params.get('search') ?? '',
    categoryId: params.get('categoryId') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    onlyAvailable: params.get('onlyAvailable') === 'true',
    page: Number(params.get('page') ?? 1),
  }
  const update = (patch) => {
    const next = { ...filters, page: 1, ...patch }
    setParams(Object.fromEntries(Object.entries(next).filter(([k, v]) => v && !(k === 'page' && v === 1)).map(([k, v]) => [k, String(v)])))
  }

  // Debounce the free-text search.
  useEffect(() => {
    const t = setTimeout(() => search !== filters.search && update({ search }), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const events = useLoad(
    () => api('/events', { query: { ...filters, from: filters.from || undefined, to: filters.to || undefined, pageSize: 12 } }),
    [params.toString()],
  )

  return (
    <>
      <PageHeader title="Upcoming events" subtitle="Find seminars, workshops, school activities and company events." />
      <Card className="mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Search" className="lg:col-span-2">
          <Input type="search" placeholder="Title, description or venue…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
        <Field label="Category">
          <Select value={filters.categoryId} onChange={(e) => update({ categoryId: e.target.value })}>
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="From">
          <Input type="date" value={filters.from} onChange={(e) => update({ from: e.target.value })} />
        </Field>
        <Field label="To">
          <Input type="date" value={filters.to} onChange={(e) => update({ to: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2 lg:col-span-5">
          <input type="checkbox" className="rounded accent-indigo-600" checked={filters.onlyAvailable} onChange={(e) => update({ onlyAvailable: e.target.checked })} />
          Only show events with seats available
        </label>
      </Card>

      <Loaded state={events}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title="No events match your filters">Try a different search or clear some filters.</EmptyState>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((e) => (
                  <EventCard key={e.id} e={e} />
                ))}
              </div>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(page) => update({ page })} />
            </>
          )
        }
      </Loaded>
    </>
  )
}
