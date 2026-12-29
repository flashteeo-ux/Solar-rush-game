import { raceApi } from './api.js'

// One socket per race. Same server clock, input validation and monotonic
// tick checks as POST. No session keys in the URL or broadcast messages.
export function bindRaceSocket(socket, db) {
  // Local SQLite already groups writes. D1 can batch writes and reads.
  const cache = db.drive ? null : {}
  let active = 0,
    role,
    room,
    key
  socket.addEventListener('message', async (event) => {
    const raw = event.data
    if (typeof raw !== 'string' || raw.length > 8192 || active >= 10) {
      socket.close(1008, 'Invalid frame')
      return
    }
    let frame
    try {
      frame = JSON.parse(raw)
    } catch {}
    const { seq, body } = frame || {}
    if (
      !Number.isSafeInteger(seq) ||
      (body?.op !== 'drive' && body?.op !== 'watch') ||
      typeof body.key !== 'string' ||
      typeof body.code !== 'string' ||
      (role && (role !== body.op || room !== body.code || key !== body.key))
    ) {
      socket.close(1008, 'Invalid race')
      return
    }
    role = body.op
    key = body.key
    room = body.code
    const started = Date.now()
    active++
    let result,
      status = 200
    try {
      const report =
        role === 'drive' && body.preview === 1
          ? (preview) => {
              if (socket.readyState === 1) socket.send(JSON.stringify({ seq, preview }))
            }
          : null
      result = await raceApi(db, body, started, role === 'drive' ? cache : null, report)
    } catch (e) {
      status = e.status || 503
      result = { error: e.status ? e.message : 'Rennserver vorübergehend nicht erreichbar.' }
    } finally {
      active--
    }
    if (socket.readyState === 1)
      socket.send(JSON.stringify({ seq, result, status, serverMs: Math.max(0, Date.now() - started) }))
  })
}
