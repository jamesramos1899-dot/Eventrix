import { useState } from 'react'
import { api } from '../../api'
import { Alert, Button, Card, EmptyState, Field, Input, Loaded, Modal, PageHeader, Table, Td, Textarea, Th, useConfirm, useLoad, useToast } from '../../components/ui'

export default function Categories() {
  const state = useLoad(() => api('/categories'))
  const toast = useToast()
  const [confirmEl, confirm] = useConfirm()
  const [editing, setEditing] = useState(null) // {id?, name, description}
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = { name: editing.name, description: editing.description || null }
      await api(editing.id ? `/categories/${editing.id}` : '/categories', { method: editing.id ? 'PUT' : 'POST', body })
      toast(editing.id ? 'Category updated' : 'Category created')
      setEditing(null)
      state.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (c) => {
    if (!(await confirm({ title: 'Delete category?', message: `"${c.name}" will be removed.`, confirmLabel: 'Delete', danger: true }))) return
    try {
      await api(`/categories/${c.id}`, { method: 'DELETE' })
      toast('Category deleted')
      state.reload()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      {confirmEl}
      <Modal
        open={!!editing}
        title={editing?.id ? 'Edit category' : 'New category'}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Go back
            </Button>
            <Button type="submit" form="category-form" busy={busy}>
              Save
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={save} className="space-y-4">
          <Alert>{error}</Alert>
          <Field label="Name">
            <Input required minLength={2} maxLength={100} autoFocus value={editing?.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          </Field>
          <Field label="Description">
            <Textarea rows={3} maxLength={500} value={editing?.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
          </Field>
        </form>
      </Modal>

      <PageHeader
        title="Categories"
        subtitle="Categories organizers can file their events under."
        actions={
          <Button
            onClick={() => {
              setError('')
              setEditing({ name: '', description: '' })
            }}
          >
            + New category
          </Button>
        }
      />
      <Loaded state={state}>
        {(cats) =>
          cats.length === 0 ? (
            <EmptyState title="No categories yet" />
          ) : (
            <Card className="overflow-hidden">
              <Table
                head={
                  <>
                    <Th>Name</Th>
                    <Th>Description</Th>
                    <Th className="text-right">Events</Th>
                    <Th className="text-right">Actions</Th>
                  </>
                }
              >
                {cats.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <Td className="font-medium text-slate-900">{c.name}</Td>
                    <Td className="text-slate-600">{c.description ?? '—'}</Td>
                    <Td className="text-right tabular-nums">{c.eventCount}</Td>
                    <Td className="text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setError('')
                          setEditing({ id: c.id, name: c.name, description: c.description ?? '' })
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50"
                        disabled={c.eventCount > 0}
                        title={c.eventCount > 0 ? 'Categories in use cannot be deleted' : undefined}
                        onClick={() => remove(c)}
                      >
                        Delete
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            </Card>
          )
        }
      </Loaded>
    </>
  )
}
