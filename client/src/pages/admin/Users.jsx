import { useState } from 'react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Badge, Button, Card, EmptyState, Input, Loaded, PageHeader, Pagination, Select, Table, Td, Th, fmtDate, useConfirm, useLoad, useToast } from '../../components/ui'

export default function Users() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(null)
  const state = useLoad(() => api('/admin/users', { query: { search, role, page, pageSize: 20 } }), [search, role, page])

  const update = async (u, body, msg) => {
    setBusy(u.id)
    try {
      const updated = await api(`/admin/users/${u.id}`, { method: 'PUT', body })
      state.setData((d) => ({ ...d, items: d.items.map((x) => (x.id === u.id ? updated : x)) }))
      toast(msg)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async (u) => {
    if (!(await confirm({ title: 'Delete user?', message: `${u.fullName} (${u.email}) will be permanently deleted.`, confirmLabel: 'Delete', danger: true }))) return
    try {
      await api(`/admin/users/${u.id}`, { method: 'DELETE' })
      toast('User deleted')
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      {confirmEl}
      <PageHeader title="Users" subtitle="Manage roles and account access." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          type="search"
          placeholder="Search name or email…"
          className="max-w-xs"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
        <Select
          className="max-w-44"
          value={role}
          onChange={(e) => {
            setRole(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All roles</option>
          <option>Participant</option>
          <option>Organizer</option>
          <option>Admin</option>
        </Select>
      </div>
      <Loaded state={state}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title="No users found" />
          ) : (
            <>
              <Card className="overflow-hidden">
                <Table
                  head={
                    <>
                      <Th>User</Th>
                      <Th>Role</Th>
                      <Th>Status</Th>
                      <Th>Joined</Th>
                      <Th className="text-right">Actions</Th>
                    </>
                  }
                >
                  {data.items.map((u) => {
                    const self = u.id === me.id
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <Td>
                          <div className="font-medium text-slate-900">
                            {u.fullName} {self && <span className="text-xs text-slate-400">(you)</span>}
                          </div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </Td>
                        <Td>
                          <Select
                            className="w-36 py-1"
                            aria-label={`Role for ${u.fullName}`}
                            value={u.role}
                            disabled={self || busy === u.id}
                            onChange={(e) => update(u, { role: e.target.value }, `${u.fullName} is now ${e.target.value === 'Admin' ? 'an' : 'a'} ${e.target.value}`)}
                          >
                            <option>Participant</option>
                            <option>Organizer</option>
                            <option>Admin</option>
                          </Select>
                        </Td>
                        <Td>
                          <Badge>{u.isActive ? 'Active' : 'Inactive'}</Badge>
                        </Td>
                        <Td className="text-slate-600">{fmtDate(u.createdAt)}</Td>
                        <Td className="text-right whitespace-nowrap">
                          {!self && (
                            <div className="flex justify-end gap-1">
                              <Button size="sm" variant="secondary" busy={busy === u.id} onClick={() => update(u, { isActive: !u.isActive }, `${u.fullName} ${u.isActive ? 'deactivated' : 'activated'}`)}>
                                {u.isActive ? 'Deactivate' : 'Activate'}
                              </Button>
                              <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => remove(u)}>
                                Delete
                              </Button>
                            </div>
                          )}
                        </Td>
                      </tr>
                    )
                  })}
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
