// Thin fetch wrapper around the EventFlow API. All paths are relative to /api.
const BASE = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'eventflow.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function errorFrom(res) {
  let message = `Request failed (${res.status})`
  try {
    const body = await res.json()
    if (body.message) message = body.message
    else if (body.errors) message = Object.values(body.errors).flat().join(' ')
    else if (body.title) message = body.title
  } catch {
    /* no JSON body */
  }
  if (res.status === 401 && tokenStore.get()) {
    // Token expired or invalid: drop it so the app returns to the login screen.
    tokenStore.clear()
    window.dispatchEvent(new Event('eventflow:logout'))
  }
  if (res.status === 403) message = "You don't have permission to do that."
  return new ApiError(res.status, message)
}

function headers(json) {
  const h = {}
  if (json) h['Content-Type'] = 'application/json'
  const t = tokenStore.get()
  if (t) h.Authorization = `Bearer ${t}`
  return h
}

export async function api(path, { method = 'GET', body, query } = {}) {
  let url = BASE + path
  if (query) {
    const qs = new URLSearchParams(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    ).toString()
    if (qs) url += `?${qs}`
  }
  const res = await fetch(url, { method, headers: headers(body !== undefined), body: body !== undefined ? JSON.stringify(body) : undefined })
  if (!res.ok) throw await errorFrom(res)
  if (res.status === 204) return null
  const type = res.headers.get('content-type') ?? ''
  return type.includes('json') ? res.json() : res.text()
}

/** Download a file (PDF / CSV) from an authenticated endpoint. */
export async function download(path, fallbackName) {
  const res = await fetch(BASE + path, { headers: headers(false) })
  if (!res.ok) throw await errorFrom(res)
  const disposition = res.headers.get('content-disposition') ?? ''
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)
  const name = match ? decodeURIComponent(match[1]) : fallbackName
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
