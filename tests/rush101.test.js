import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { openDB } from '../server/sqlite.js'
import { teamTotals } from '../server/squads.js'
import { raceLink } from '../src/link.js'
import { validateProfile } from '../src/profile.js'

test('Team flight keeps allies safe, including six bots and a withdrawal', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const cache = {},
    reports = []
  let code
  const send = (who, op, now, params = {}) =>
    raceApi(
      db,
      { op, key: who.repeat(64), code, track: 4, kit: 0, ...params },
      now,
      op === 'drive' ? cache : null,
      (p) => reports.push(p)
    )
  const host = await send('a', 'create', 100000, { squad: true, rockets: true })
  code = host.code
  const other = await send('b', 'join', 100045)
  const { start, players } = await send('a', 'go', 100100, { fill: false })
  const sides = players.map((p) => [p.id, p.team])
  assert.deepEqual(
    players.map((p) => p.team),
    [0, 1, 0, 1, 0, 1, 0, 1]
  )
  assert.equal(players.filter((p) => p.bot).length, 6)
  const teams = new Map(sides)
  let launches = 0
  for (let i = 0; i < 10; i++) {
    const data = await send('a', 'drive', start + 500 * (i + 1), {
      from: i * 60,
      inputs: Array(60).fill(100 + 3072)
    })
    assert.deepEqual(
      data.players.map((p) => [p.id, p.team]),
      sides
    )
    for (const p of data.players) {
      for (const shot of p.arsenal?.shots || []) {
        assert.ok(teams.has(shot.target))
        assert.notEqual(teams.get(shot.target), p.team)
        launches++
      }
    }
  }
  assert.ok(launches > 0)
  assert.equal(reports.length, 10)
  assert.equal(reports[0].tick, 60)
  assert.ok(reports[0].shieldEnd > 60)
  assert.deepEqual(Object.keys(reports[0]).sort(), [
    'ammo',
    'ready',
    'recharge',
    'shieldEnd',
    'shots',
    'tick'
  ])
  await send('b', 'leave', start + 5050)
  const check = await send('a', 'sync', start + 5100)
  assert.deepEqual(
    check.players.map((p) => [p.id, p.team]),
    sides
  )
  assert.equal(check.players.find((p) => p.id === other.id).stale, true)
  await assert.rejects(
    send('b', 'drive', start + 5150, { from: 0, inputs: [100] }),
    (e) => e.status === 403
  )
  assert.equal(reports.length, 10)
})
test('Equal finishes share a place and friendly or unknown hit credits are ignored', () => {
  const row = (id, finish, landed = {}) => ({ id, finish, state: { arsenal: { landed } } })
  assert.deepEqual(
    teamTotals([
      row('a', 1200, { b: 2, c: 3 }),
      row('b', 1200, { a: 1, z: 4 }),
      row('c', 1300),
      row('d', 0)
    ]),
    [16, 12]
  )
  assert.equal(validateProfile({ telemetry: 'false' }).telemetry, false)
  assert.equal(validateProfile({ telemetry: true }).telemetry, true)
})
test('Provisional socket response cannot acknowledge a packet or outlive it', async (t) => {
  let socket
  t.mock.property(
    globalThis,
    'WebSocket',
    class {
      constructor() {
        socket = this
        this.readyState = 1
      }
      send(msg) {
        this.seq = JSON.parse(msg).seq
      }
      close() {
        this.readyState = 3
      }
    }
  )
  globalThis.location = new URL('https://example.org')
  t.after(() => {
    delete globalThis.location
  })
  const previews = []
  const link = raceLink((p) => previews.push(p))
  link.connect()
  const answer = link.send({ op: 'drive' })
  const deliver = (data) => socket.onmessage({ data: JSON.stringify({ seq: socket.seq, ...data }) })
  deliver({ preview: { tick: 8 } })
  deliver({ status: 200, result: { tick: 6 } })
  deliver({ preview: { tick: 9 } })
  assert.equal((await answer).result.tick, 6)
  assert.deepEqual(previews, [{ tick: 8 }])
  link.close()
})
