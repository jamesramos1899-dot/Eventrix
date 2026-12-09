import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const cx = (...c) => c.filter(Boolean).join(' ')

// ---------------- formatting ----------------
export const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
export const fmtTime = (d) => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
export const fmtDateTime = (d) => `${fmtDate(d)}, ${fmtTime(d)}`
export function fmtRange(start, end) {
  const s = new Date(start)
  const e = new Date(end)
  return s.toDateString() === e.toDateString() ? `${fmtDate(s)} Â· ${fmtTime(s)} â€“ ${fmtTime(e)}` : `${fmtDateTime(s)} â€“ ${fmtDateTime(e)}`
}
/** ISO string -> value for <input type="datetime-local"> in the user's local time. */
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null)

// ---------------- data hook ----------------
/** Runs an async loader whenever deps change. Returns { data, error, loading, reload, setData }. */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    loader()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), [])
  return { ...state, reload, setData }
}

// ---------------- toasts ----------------
const ToastContext = createContext(() => {})
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, kind = 'success') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, message, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              'rounded-lg px-4 py-3 text-sm font-medium shadow-lg ring-1',
              t.kind === 'error' ? 'bg-red-50 text-red-800 ring-red-200' : 'bg-white text-slate-800 ring-slate-200',
            )}
          >
            {t.kind === 'error' ? 'âš  ' : 'âœ“ '}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
export const useToast = () => useContext(ToastContext)

// ---------------- primitives ----------------
const buttonStyles = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-indigo-300',
  secondary: 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
  ghost: 'text-slate-600 hover:bg-slate-100 disabled:text-slate-300',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-300',
}
export function Button({ variant = 'primary', size = 'md', className, busy, children, ...props }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        buttonStyles[variant],
        className,
      )}
      disabled={busy || props.disabled}
      {...props}
    >
      {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  )
}

const fieldBase =
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none'

export function Field({ label, hint, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}
export const Input = ({ className, ...p }) => <input className={cx(fieldBase, className)} {...p} />
export const Textarea = ({ className, ...p }) => <textarea className={cx(fieldBase, className)} {...p} />
export const Select = ({ className, children, ...p }) => (
  <select className={cx(fieldBase, 'pr-8', className)} {...p}>
    {children}
  </select>
)

export const Card = ({ className, children }) => (
  <div className={cx('rounded-xl bg-white shadow-sm ring-1 ring-slate-200', className)}>{children}</div>
)

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

const badgeStyles = {
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Registered: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Attended: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Pending: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  Rejected: 'bg-red-50 text-red-700 ring-red-600/20',
  Cancelled: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Full: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  Past: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}
export function Badge({ children, tone }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', badgeStyles[tone ?? children] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20')}>
      {children}
    </span>
  )
}

export function Spinner({ className }) {
  return (
    <div className={cx('flex justify-center py-10', className)} role="status" aria-label="Loading">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  )
}

export function Alert({ children, kind = 'error' }) {
  if (!children) return null
  return (
    <div className={cx('rounded-lg px-4 py-3 text-sm ring-1', kind === 'error' ? 'bg-red-50 text-red-800 ring-red-200' : 'bg-indigo-50 text-indigo-800 ring-indigo-200')}>
      {children}
    </div>
  )
}

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-slate-200 px-6 py-12 text-center">
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  )
}

/** Wraps a load state: spinner while loading, error alert on failure, else children(data). */
export function Loaded({ state, children }) {
  if (state.loading && !state.data) return <Spinner />
  if (state.error) return <Alert>{state.error.message}</Alert>
  return children(state.data)
}

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <div className="mt-6 flex items-center justify-between text-sm text-slate-600">
      <span>
        Page {page} of {pages} Â· {total} total
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          â† Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next â†’
        </Button>
      </div>
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-xl bg-white shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-900">{title}</div>
        <div className="space-y-4 px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Returns [confirmElement, ask(options) => Promise<boolean>] for a confirm dialog. */
export function useConfirm() {
  const [req, setReq] = useState(null)
  const ask = useCallback((opts) => new Promise((resolve) => setReq({ ...opts, resolve })), [])
  const close = (v) => {
    req?.resolve(v)
    setReq(null)
  }
  const el = (
    <Modal
      open={!!req}
      title={req?.title ?? 'Are you sure?'}
      onClose={() => close(false)}
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)}>
            Go back
          </Button>
          <Button variant={req?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
            {req?.confirmLabel ?? 'Confirm'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">{req?.message}</p>
    </Modal>
  )
  return [el, ask]
}

export const Th = ({ children, className }) => (
  <th className={cx('px-4 py-3 text-left text-xs font-semibold tracking-wide text-slate-500 uppercase', className)}>{children}</th>
)
export const Td = ({ children, className }) => <td className={cx('px-4 py-3 text-sm', className)}>{children}</td>
export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}
