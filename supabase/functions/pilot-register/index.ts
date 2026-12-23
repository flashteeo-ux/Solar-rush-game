// Only issue a brand-new random game identity. Never accept an email, role,
// password, redirect or user metadata from the public request.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
  'Cache-Control': 'no-store'
}
const reply = (status: number, data: object = {}) => Response.json(data, { status, headers })
const hex = (bytes: Uint8Array) => Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return reply(405)
  const base = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!base || !key) return reply(503)
  const post = (path: string, body: object) =>
    fetch(base + path, {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  try {
    const address =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown'
    const source = hex(
      new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(address + '|' + key))
      )
    )
    const limit = await post('/rest/v1/rpc/sr_allow_registration', { source })
    if (!limit.ok) return reply(503, { error: 'limits' })
    if ((await limit.json()) !== true) return reply(429)
    const id = hex(crypto.getRandomValues(new Uint8Array(8)))
    const secret = hex(crypto.getRandomValues(new Uint8Array(16)))
    const user = await post('/auth/v1/admin/users', {
      email: 'sr-' + id + '@pilots.invalid',
      password: secret,
      email_confirm: true
    })
    if (!user.ok) return reply(503, { error: 'creation' })
    await user.body?.cancel()
    return reply(201, { code: id + secret })
  } catch {
    return reply(503)
  }
})
