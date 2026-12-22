import { test } from 'node:test'
import assert from 'node:assert/strict'
import { packMarks, restoreMarks } from '../src/netstate.js'
import { Race } from '../src/race.js'
import { initNetCombat, reconcile, onlineEffects } from '../src/netcombat.js'
import { openDB } from '../server/sqlite.js'
import { raceApi } from '../server/api.js'

test('All tracks restore pad and wall changes, including the leftmost lane', () => {
  for (let i = 0; i < 100; i++) {
    const { layout } = new Race(i, undefined, true)
    const copy = structuredClone(layout)
    layout.forEach((r, j) =>
      Object.assign(r, { used: j % 2 === 0, hit: j % 4 !== 0, hitLane: j % 4 ? (j % 4) - 1 : null })
    )
    assert.deepEqual(restoreMarks(copy, packMarks(layout)), layout)
  }
})
test('Compact responses replay to the same state, omit expired shots and keep the result', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const send = (key, op, now, opts = {}) =>
    raceApi(db, { key: key.repeat(64), track: 4, kit: 0, op, compact: 1, ...opts }, now)
  const { code, id } = await send('a', 'create', 1000, { rockets: true })
  await send('b', 'join', 1100, { code })
  const { start } = await send('a', 'go', 1200, { code })
  const drive = (k, from, len, cmd = 100) =>
    send(k, 'drive', start + Math.ceil(((from + len) * 1000) / 120), {
      code,
      from,
      inputs: Array(len).fill(cmd)
    })
  await drive('b', 0, 12)
  await drive('a', 0, 12)
  const fired = await drive('a', 12, 12, 1124)
  assert.equal(fired.players.find((p) => p.id === id).arsenal.shots.length, 1)
  await drive('b', 12, 228)
  const current = await drive('a', 24, 216)
  const full = await send('a', 'sync', start + 2000, { code, compact: 0 })
  const me = current.players.find((p) => p.id === id)
  assert.equal(me.arsenal.shots.length, 0)
  assert.equal(current.players.find((p) => p.id !== id).arsenal.landed[id], 1)
  assert.ok(JSON.stringify(current).length < JSON.stringify(full).length)
  const g = new Race(4, undefined, true)
  g.online = current
  initNetCombat(g)
  reconcile(g, current, me, [])
  assert.deepEqual(g.layout, full.snapshot.layout)
  assert.deepEqual(g.player, full.snapshot.player)
  assert.equal(g.time, full.snapshot.time)
  onlineEffects(g, 0.01)
  assert.equal(g.combat.shots.length, 0)
})
test('Local server and hosted worker use identical pilot IDs', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const b = { op: 'board', track: 0, key: '9'.repeat(64) }
  const local = await raceApi(db, b)
  const worker = await raceApi({ prepare: db.prepare }, b)
  assert.equal(local.id, worker.id)
})
test('Concurrent retries commit once and late readers see the same ammo count', async (t) => {
  const { mkdtempSync, rmSync, mkdirSync } = await import('node:fs')
  mkdirSync('test-results', { recursive: true })
  const tmp = mkdtempSync('test-results/commit-')
  const db = openDB(tmp + '/race.sqlite')
  t.after(() => {
    db.close()
    rmSync(tmp, { recursive: true, force: true })
  })
  const send = (k, op, now, extra = {}) =>
    raceApi(db, { op, key: k.repeat(64), kit: 0, track: 0, compact: 1, ...extra }, now)
  const { code, id } = await send('a', 'create', 1000, { rockets: true })
  await send('b', 'join', 1010, { code })
  const { start } = await send('a', 'go', 1020, { code })
  await send('b', 'drive', start + 100, { code, from: 0, inputs: Array(12).fill(100) })
  const responses = await Promise.all(
    Array.from({ length: 8 }, () =>
      send('a', 'drive', start + 100, { code, from: 0, inputs: Array(12).fill(1124) })
    )
  )
  for (const d of responses) {
    const own = d.players.find((p) => p.id === id)
    assert.equal(own.tick, 12)
    assert.equal(own.arsenal.ammo, 2)
    assert.equal(own.arsenal.shots.length, 1)
  }
})
