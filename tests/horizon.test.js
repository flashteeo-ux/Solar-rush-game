import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { teamScore, advanceMode, modeStatus } from '../src/modes.js'
import { initCombat, tickCombat } from '../src/combat.js'
import { validateProfile } from '../src/profile.js'
import { daily, level, lock, logFinish, logbook } from '../src/progress.js'
import { freeFlight, compass } from '../src/free.js'
import { capture, playback } from '../src/reel.js'
import { raceApi } from '../server/api.js'
import { clubApi } from '../server/club.js'
import { openDB } from '../server/sqlite.js'
import { encodeLook, validLook, decodeLook } from '../src/finish-code.js'
import { DriveWindow } from '../src/netstate.js'
const race = (rule) => {
  const g = new Race(4)
  g.rule = rule
  g.reset()
  return g
}
test('Royale ends on the last cut and stops early on knockout', () => {
  const g = race('royale')
  for (let i = 1; i <= 13; i++) {
    g.player.s = (g.track.length * i) / 14 + 1
    g.step(STEP)
    assert.equal(g.field.length, 14 - i)
  }
  assert.ok(g.modeWon && g.player.finish)
  g.reset()
  g.enemies[0].s = g.track.length * 0.1
  g.step(STEP)
  assert.ok(g.knockedOut)
})
test('4v4 locks only enemies and scores missiles', () => {
  const g = race('squad')
  assert.equal(g.field.filter((p) => p.team === 0).length, 4)
  assert.equal(g.field.length, 8)
  g.enemies.forEach((r, i) => {
    r.s = i === 1 ? 8 : 50 + i * 4
    r.x = 0
  })
  initCombat(g)
  assert.equal(g.combat.target.team, 1)
  g.time = 1
  tickCombat(g, STEP, { fire: true })
  const shot = g.combat.shots[0]
  assert.equal(shot.target.team, 1)
  shot.defense = null
  for (let i = 0; i < 150; i++) {
    g.time += STEP
    tickCombat(g, STEP, {})
  }
  assert.equal(g.frags[0], 1)
  assert.equal(
    teamScore(g).reduce((a, b) => a + b),
    38
  )
})
test('Extreme hazards warn before impact and never double count', () => {
  const g = race('extreme')
  assert.equal(new Set(g.hazards.map((h) => h.kind)).size, 3)
  assert.match(modeStatus(g), /Lava/)
  const h = g.hazards[0]
  Object.assign(g.player, { s: h.s, x: h.x, v: 100 })
  for (let i = 0; i < 2; i++) advanceMode(g, STEP, 0, false, 0)
  assert.equal(g.hits, 1)
  assert.ok(g.player.v < 80)
})
test('Free flight supports altitude, heading, ring collection and restart', () => {
  const g = freeFlight(() => {})
  for (let i = 0; i < 550; i++) g.step(STEP)
  assert.equal(g.found.size, 1)
  for (let i = 0; i < 120; i++) g.step(STEP, { steer: 1, boost: true })
  assert.ok(g.y > 30 && g.yaw > 0)
  assert.match(compass(g), /m/)
  g.reset()
  assert.equal(g.found.size, 0)
})
test('Daily credits, season payout, vehicle levels, unlocks and profile round trip', () => {
  const p = validateProfile({}),
    today = '2027-01-02'
  assert.ok(daily(p, today))
  assert.ok(!daily(p, today))
  assert.ok(daily(p, '2027-01-03'))
  const initial = p.sponsor.credits
  assert.ok(lock(p.logbook, 15))
  for (let i = 0; i < 10; i++) {
    const g = race('classic')
    Object.assign(g, { position: 1, pads: 5, maxSpeed: 381 })
    Object.assign(g.player, { s: g.track.length, finish: 35 })
    assert.ok(logFinish(p, g, '2027-01-03'))
    assert.equal(logFinish(p, g, '2027-01-03'), '')
  }
  assert.equal(p.sponsor.credits, initial + 750)
  assert.equal(p.logbook.speed, 381)
  assert.ok(!lock(p.logbook, 15) && !lock(p.logbook, 16))
  assert.equal(logbook(p.logbook, '2027-02-02').season, 0)
  assert.equal(level(10000), 100)
  p.workshop.airframe = 16
  assert.equal(validateProfile(JSON.parse(JSON.stringify(p))).workshop.airframe, 16)
  assert.equal(validateProfile({ workshop: { airframe: 16 } }).workshop.airframe, 0)
})
test('Full replay keeps the start, interpolates through eliminations and bounds memory', () => {
  const g = race('royale')
  Object.assign(g, { reel: [], fullReel: true })
  for (let i = 0; i < 6000; i++) {
    g.time = i * 0.1
    g.player.s = i
    if (i === 101) g.enemies.shift()
    capture(g)
  }
  assert.ok(g.reel.length <= 3000)
  assert.equal(g.reel[0].time, 0)
  assert.ok(Math.abs(playback(g, 10.05).player.s - 100.5) < 0.001)
  assert.equal(playback(g, 605), null)
})
test('WebSocket pacing stays at 38-45ms on fast links', () => {
  const w = new DriveWindow()
  w.rtt = 75
  w.samples = 9
  assert.equal(w.period(true, true), 38)
  assert.equal(w.period(false, true), 45)
  assert.equal(w.capacity(true), 3)
  w.rtt = 415
  assert.ok(w.period(true, true) <= 50)
  assert.equal(w.capacity(true), 10)
  w.spread = 200
  assert.equal(w.capacity(), 2)
})
test('Clan grid checks credentials, watch takes no seat, three standings use verified finishes', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const reg = async (clan) => {
    const { code: key } = await clubApi(db, { op: 'register' })
    await clubApi(db, { op: 'name', key, name: clan })
    await clubApi(db, { op: 'clan', key, clan })
    return key
  }
  const a = await reg('COMET'),
    b = await reg('STARS')
  const send = (id, op, now, p = {}) =>
    raceApi(db, { track: 4, key: id.repeat(64), op, kit: 0, ...p }, now)
  const time = Date.UTC(2026, 5, 23)
  const { tour } = await send('a', 'world', time)
  assert.equal(new Set(tour).size, 3)
  const { code } = await send('a', 'create', time, { clanRace: true, club: a, track: tour[0] })
  await assert.rejects(send('a', 'go', time + 1, { code }))
  await assert.rejects(send('c', 'join', time + 1, { code }))
  await assert.rejects(send('c', 'join', time + 1, { code, club: a }))
  await send('b', 'join', time + 2, { code, club: b })
  const { start } = await send('a', 'go', time + 3, { code })
  const custom = {
    enabled: true,
    colors: ['#abc012', '#bbee88', '#123abc', '#024fbd'],
    wing: 3,
    engine: 2,
    pigment: 1,
    number: 8
  }
  const look = encodeLook({ workshop: custom })
  assert.ok(validLook(look) && !validLook(look + '0'))
  assert.deepEqual(decodeLook(look, 6), { ...custom, airframe: 6 })
  for (let tick = 0; tick < 18000; tick += 240) {
    const now = start + ((tick + 240) * 1000) / 120
    const { players } = await send('a', 'drive', now, {
      code,
      inputs: Array(240).fill(356),
      from: tick,
      airframe: 6,
      look
    })
    if (tick === 0) {
      const watch = await send('e', 'watch', now, { code })
      assert.equal(watch.players.length, 2)
      assert.equal(watch.players.find((p) => p.p)?.p.look, look)
      assert.ok(watch.spectator)
    }
    if (players.some((p) => p.finish)) break
  }
  for (const op of ['world', 'season', 'clans']) {
    const { rows } = await send('c', op, start + 150000)
    assert.equal(rows.length, 1, op)
    assert.equal(rows[0].courses, 1)
    if (op === 'clans') assert.equal(rows[0].id, 'COMET')
  }
})
test('Matchmaking uses verified speed first, then admits a different group after twenty seconds', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const send = (who, op, now, code) =>
    raceApi(db, { op, code, track: 4, kit: 0, key: who.repeat(64) }, now)
  const { id } = await send('a', 'board', 1000)
  await db.prepare('INSERT INTO scores(track,id,ms,kit,recorded) VALUES(4,?,24000,0,500)').bind(id).run()
  const expert = await send('a', 'quick', 1000)
  const novice = await send('b', 'quick', 2000)
  assert.notEqual(expert.code, novice.code)
  const pair = await send('c', 'quick', 3000)
  assert.equal(pair.code, novice.code)
  await send('a', 'sync', 11000, expert.code)
  await send('a', 'sync', 20500, expert.code)
  const open = await send('d', 'quick', 22000)
  assert.equal(open.code, expert.code)
  assert.ok(open.start)
})
test('Socket batches write and read in one transaction, recover from a competing HTTP packet, never cross rooms', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const send = (op, now, params = {}, cache = null) =>
    raceApi(db, { key: '1'.repeat(64), op, kit: 0, track: 4, ...params }, now, cache)
  const { code, id } = await send('create', 1000, { rockets: true })
  await send('join', 1100, { code, key: '2'.repeat(64) })
  const { start } = await send('go', 1250, { code, fill: false })
  const cache = {}
  const drive = (i, value = 100, lane = cache) =>
    send('drive', start + 50 * i, { code, from: 0, inputs: Array(6 * i).fill(value), compact: 2 }, lane)
  const first = await drive(1)
  assert.equal(first.players.find((p) => p.id === id).tick, 6)
  const original = db.batch.bind(db)
  let batches = 0
  db.batch = (items) => {
    if (items.length !== 2) return original(items)
    batches++
    return [items[0].run(), items[1].all()]
  }
  const fast = await drive(2)
  assert.equal(fast.players.find((p) => p.id === id).tick, 12)
  assert.equal(fast.batched, true)
  assert.equal(batches, 1)
  // A reconnect via HTTP has taken over since the last snapshot.
  const winner = await drive(3, 200, null)
  const stale = await drive(4, 0)
  assert.deepEqual(stale.snapshot, winner.snapshot)
  assert.equal(batches, 2)
  const resumed = await drive(5, 100)
  assert.equal(resumed.players.find((p) => p.id === id).tick, 30)
  const other = await send('create', start + 260, { rockets: true })
  await assert.rejects(send('drive', start + 280, { code: other.code, from: 0, inputs: [100] }, cache))
  await assert.rejects(
    send('drive', start + 290, { code, from: 0, key: 'e'.repeat(64), inputs: [100] }, cache)
  )
  const [a, b] = await Promise.all([drive(7), drive(8)])
  assert.ok(a.players.find((p) => p.id === id).tick >= 42)
  assert.equal(b.players.find((p) => p.id === id).tick, 48)
  const current = await send('sync', start + 401, { code, compact: 2 })
  assert.deepEqual(current.snapshot, b.snapshot)
})
