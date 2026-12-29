import { backend } from './hosting.js'
export function credentials(code) {
  const raw = code.replace(/[\s-]/g, '').toLowerCase()
  if (!/^[a-f0-9]{48}$/.test(raw)) throw Error('Der Anmeldecode muss 48 Zeichen enthalten.')
  return raw
}
const session = 'solar-club-local-v1'
export function identity() {
  try {
    return localStorage.getItem(session)
  } catch {
    return null
  }
}
export function login(key) {
  if (key) localStorage.setItem(session, key)
  else localStorage.removeItem(session)
}
export async function api(op, fields = {}, key = identity()) {
  const res = await fetch(backend + '/api/club', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...fields, op, key }),
    signal: AbortSignal.timeout(15000)
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('Spielserver nicht erreichbar. Starte den lokalen Server.')
  const result = await res.json()
  if (!res.ok) {
    if (res.status === 401 && key === identity()) login(null)
    throw Error(result.error)
  }
  return result
}
