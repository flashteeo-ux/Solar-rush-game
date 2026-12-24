import { request, Agent } from 'node:http'
// Dedicated local HTTP server, ephemeral port and DB. Never send load to a live site.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const humans = Number(process.argv[4] ?? 8)
assert(Number.isInteger(humans) && humans >= 1 && humans <= 8)
const rooms = Number(process.argv[2] || 24),
  seconds = Number(process.argv[3] || 90)
assert(Number.isInteger(rooms) && rooms > 0 && rooms <= 64 && seconds >= 5 && seconds <= 150)
await mkdir('test-results', { recursive: true })
const cwd = await mkdtemp('test-results/load-')
const sockets = new Agent({ keepAlive: true, maxSockets: rooms * 8, maxFreeSockets: rooms * 8 })
const server = spawn(process.execPath, [resolve('server/local.js')], {
  cwd,
  env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'inherit']
})
try {
  const port = String((await once(server.stdout, 'data'))[0])
    .trim()
    .split(' ')
    .at(-1)
  let peakAt = 0,
    peak = 0
  const latency = [],
    gaps = [],
    sizes = [],
    errors = []
  const groups = Array.from({ length: rooms }, (_, n) =>
    Array.from({ length: humans }, (_, i) => ({
      i,
      track: [0, 4, 8, 12][n % 4],
      kit: i % 3,
      key: randomBytes(32).toString('hex'),
      tick: 0
    }))
  )
  async function send(p, op, fields = {}) {
    const at = performance.now()
    const { key, track, kit, code } = p
    const raw = await new Promise((ok, fail) => {
      const req = request(
        {
          host: '127.0.0.1',
          port,
          path: '/api/race',
          agent: sockets,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(5100)
        },
        (res) => {
          let data = ''
          res.setEncoding('utf8')
          res.on('data', (part) => (data += part))
          res.on('error', fail)
          res.on('end', () =>
            res.statusCode === 200 ? ok(data) : fail(Error(res.statusCode + ' ' + data.slice(0, 100)))
          )
        }
      )
      req.on('error', fail)
      req.end(JSON.stringify({ op, key, track, kit, code, compact: 2, ...fields }))
    })
    const d = JSON.parse(raw)
    if (op === 'drive') {
      latency.push(performance.now() - at)
      if (latency.at(-1) > peak) {
        peak = latency.at(-1)
        peakAt = Date.now() - p.start
      }
      sizes.push(Buffer.byteLength(raw))
    }
    return d
  }
  await Promise.all(
    groups.map(async (group) => {
      const d = await send(group[0], 'create', { rockets: true })
      for (const p of group) p.code = d.code
      await Promise.all(group.slice(1).map((p) => send(p, 'join').then((d) => (p.id = d.id))))
    })
  )
  const starts = await Promise.all(
    groups.map(async (group) => {
      const d = await send(group[0], 'go')
      assert.equal(d.players.length, 8)
      assert.equal(d.players.filter((r) => r.bot).length, 8 - humans)
      for (const p of group) {
        p.start = d.start
        p.id = group.indexOf(p) === 0 ? d.id : p.id
        p.ids = d.players.map((r) => r.id).join()
      }
      return d.start
    })
  )
  const start = Math.min(...starts)
  console.log('Ready', rooms, 'rooms', rooms * 8, 'pilots')
  await Promise.all(
    groups.flat().map(async (p, i) => {
      await wait(p.start - Date.now() + 25 + ((i * 37) % 130))
      try {
        while (!p.finish && Date.now() < p.start + seconds * 1000) {
          const end = Math.min(p.tick + 600, Math.floor((Date.now() - p.start) * 0.12))
          if (end <= p.tick) {
            await wait(10)
            continue
          }
          const inputs = Array.from({ length: end - p.tick }, (_, j) => {
            const t = p.tick + j
            return (
              (100 + Math.round(28 * Math.sin(t / 37 + i))) |
              1024 |
              ((t + 90 * i) % 790 < 100 ? 2048 : 0) |
              ((t + 54 * i) % 360 < 90 ? 256 : 0)
            )
          })
          const sent = performance.now()
          const d = await send(p, 'drive', { from: p.tick, inputs })
          const now = Date.now()
          if (p.last) gaps.push(now - p.last)
          p.last = now
          assert(d.rockets && d.players.map((r) => r.id).join() === p.ids)
          const me = d.players.find((r) => r.id === d.id)
          assert(
            me.tick >= p.tick && me.tick <= end && Number.isFinite(d.snapshot.player.s) && !me.stale
          )
          p.tick = me.tick
          p.finish = me.finish
          p.a = me.arsenal
          if (!p.finish) await wait(Math.max(0, 100 - (performance.now() - sent)))
        }
      } catch (e) {
        errors.push(e.message)
      }
    })
  )
  const elapsed = (Date.now() - start) / 1000
  for (const group of groups) {
    let state = await send(group[0], 'sync')
    while (
      seconds >= 90 &&
      state.players.some((p) => p.bot && !p.finish) &&
      Date.now() - start < seconds * 1000
    ) {
      await wait(250)
      state = await send(group[0], 'sync')
    }
    const totals = await send(group[0], 'sync', { compact: 0 })
    for (const p of group) p.a = totals.players.find((r) => r.id === p.id)?.arsenal
    if (seconds >= 90) assert.equal(state.players.filter((p) => p.finish).length, 8)
    for (const p of group)
      if (p.finish) assert(state.players.some((r) => r.id === p.id && r.finish === p.finish))
  }
  assert.equal((await send(groups[0][0], 'week')).rows.length, 0)
  const pilots = groups.flat()
  const sum = (k) => pilots.reduce((s, p) => s + (p.a?.[k] || 0), 0)
  const stats = (a) => {
    a.sort((x, y) => x - y)
    return [0.5, 0.95, 0.99, 1].map((f) => Math.round(a[Math.ceil(f * a.length) - 1]))
  }
  console.log(
    JSON.stringify({
      rooms,
      pilots: pilots.length,
      bots: rooms * (8 - humans),
      seconds: elapsed,
      requests: latency.length,
      finished: pilots.filter((p) => p.finish).length,
      ms: stats(latency),
      peakAt,
      over500: latency.filter((t) => t > 500).length,
      gapMs: stats(gaps),
      meanBytes: Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length),
      fired: sum('fired'),
      hits: sum('received'),
      blocks: sum('blocks'),
      dodges: sum('dodges'),
      errors: errors.length,
      examples: errors.slice(0, 2)
    })
  )
  assert.equal(errors.length, 0)
  if (seconds >= 90) assert(pilots.every((p) => p.finish))
} finally {
  sockets.destroy()
  server.kill()
  await once(server, 'exit')
  await rm(cwd, { recursive: true, force: true })
}
