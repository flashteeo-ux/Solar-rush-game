// Public anon JWT for the Supabase Edge gateway. No administrative permissions.
const gatewayToken =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4c2tpZnNnbGx5ZWF3cWZ5b2NjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwMzUwOTYsImV4cCI6MjExMzYxMTA5Nn0.HrxjfDCSO6ayIsHQ1tyqqMEunfin2NAJeZNbgC0k0OI'
export function credentials(code) {
  const raw = code.replace(/[\s-]/g, '').toLowerCase()
  if (!/^[a-f0-9]{48}$/.test(raw)) throw Error('Der Anmeldecode muss 48 Zeichen enthalten.')
  return { email: 'sr-' + raw.slice(0, 16) + '@pilots.invalid', password: raw.slice(16) }
}
export async function register(endpoint, publishable) {
  const r = await fetch(endpoint + '/functions/v1/pilot-register', {
    method: 'POST',
    headers: { apikey: publishable, Authorization: 'Bearer ' + gatewayToken },
    signal: AbortSignal.timeout(20000)
  })
  if (r.status === 429) throw Error('Zu viele Registrierungen. Bitte in zehn Minuten erneut versuchen.')
  if (!r.ok) throw Error('Registrierung gerade nicht verfügbar (' + r.status + ').')
  const { code } = await r.json()
  credentials(code)
  return code.match(/.{8}/g).join('-')
}
