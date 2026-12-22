import test from 'node:test'
import assert from 'node:assert/strict'
import { openDB } from '../server/sqlite.js'
import { raceApi } from '../server/api.js'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function fixture(t) {
  const db = openDB()
  t.after(() => db.close())
  const send = (pilot, op, now, more = {}) =>
    raceApi(db, { key: pilot.repeat(64), track: 4, kit: 0, op, ...more }, now)
  return { send, db }
}

test('Quick play pairs simultaneous pilots by course without exposing a join code', async (t) => {
  const { send } = fixture(t)
  const requests = Array.from('123456789abcdef0', (key) => send(key, 'quick', 10000))
  const rooms = await Promise.all(requests)
  assert.equal(new Set(rooms.map((r) => r.code)).size, 8)
  assert.equal(rooms.filter((r) => r.host).length, 8)
  for (const r of rooms) {
    const pair = rooms.filter((s) => s.code === r.code)
    assert.equal(pair.length, 2)
    assert.equal(
      pair.some((s) => s.start === 15000),
      true
    )
    assert.equal(r.quick, true)
  }
  const lobby = await send('a', 'quick', 12000, { track: 2 })
  const other = await send('d', 'quick', 13000, { track: 3 })
  assert.equal(other.start, 0)
  assert.notEqual(lobby.code, other.code)
  assert.deepEqual((await send('e', 'board', 13001)).rooms, [])
  await assert.rejects(send('c', 'join', 13002, { code: lobby.code }))
  await assert.rejects(send('a', 'go', 13002, { code: lobby.code }))
  const challenger = await send('c', 'quick', 13003, { track: 2 })
  const ready = await send('a', 'sync', 14003, { code: lobby.code })
  assert.equal(challenger.start, 18003)
  assert.equal(ready.start, challenger.start)
  assert.deepEqual(challenger.players, ready.players)
})

test('Quick play skips disconnected pilots, prevents self-matches and allows cancellation', async (t) => {
  const { send } = fixture(t)
  await send('a', 'quick', 1000)
  const second = await send('a', 'quick', 1300)
  assert.equal(second.start, 0)
  const newcomer = await send('b', 'quick', 15000)
  assert.equal(newcomer.start, 0)
  await assert.rejects(send('a', 'sync', 15001, { code: second.code }))
  await send('b', 'leave', 15200, { code: newcomer.code })
  const fresh = await send('c', 'quick', 15300)
  assert.equal(fresh.start, 0)
  assert.equal(fresh.players.length, 1)
})

test('Weekly rankings aggregate best results across courses, handle ties, and reset at Monday midnight UTC', async (t) => {
  const { db, send } = fixture(t)
  const start = Date.UTC(2026, 11, 14)
  const { id, since, until } = await send('a', 'week', start)
  assert.equal(since, start)
  assert.equal(until, start + 604800000)
  const add = (pilot, track, ms) =>
    db.prepare('INSERT INTO weekly_best VALUES(?,?,?,?)').bind(since, track, pilot, ms).run()
  add(id, 1, 20000)
  add(id, 4, 22000)
  add('A', 1, 20000)
  add('B', 1, 20100)
  add('C', 4, 21000)
  const { rows, personal } = await send('a', 'week', until - 1)
  assert.equal(personal.points, 180)
  assert.equal(personal.courses, 2)
  assert.deepEqual(
    rows.map((r) => r.rank),
    [1, 2, 2, 4]
  )
  assert.deepEqual(
    rows.map((r) => r.points),
    [180, 100, 100, 60]
  )
  assert.equal((await send('a', 'week', until)).rows.length, 0)
})

test('A new week accepts a slower verified run while retaining the course record', async (t) => {
  const { send } = fixture(t)
  const start = Date.UTC(2026, 11, 14)
  let best
  for (const week of [0, 1]) {
    const stamp = start + 604800000 * week
    const room = await send('1', 'trial', stamp)
    let row = room.players[0]
    while (!row.finish && row.tick < 20000) {
      const result = await send('1', 'drive', room.start + (row.tick + 600) / 0.12, {
        code: room.code,
        from: row.tick,
        inputs: Array(600).fill(week ? 612 : 356)
      })
      row = result.players[0]
    }
    assert.ok(row.finish)
    best ??= row.finish
    if (week) assert.ok(row.finish > best)
    assert.equal((await send('1', 'week', stamp + 200000)).personal.points, 100)
    assert.equal((await send('1', 'board', stamp + 200000)).personal.ms, best)
  }
})

test('Existing version 1 SQLite database migrates in place and retains scores', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'solar-test-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const file = join(dir, 'test.sqlite')
  const old = new DatabaseSync(file)
  old.exec(readFileSync(new URL('../drizzle/0000_races.sql', import.meta.url), 'utf8'))
  old.exec("PRAGMA user_version=1; INSERT INTO scores VALUES(4,'rival',27888,0,0)")
  old.close()
  for (let n = 0; n < 2; n++) {
    const db = openDB(file)
    try {
      const args = { key: 'b'.repeat(64), track: 4 }
      assert.equal((await raceApi(db, { op: 'board', ...args })).scores[0].ms, 27888)
      assert.equal((await raceApi(db, { op: 'week', ...args })).rows.length, 0)
    } finally {
      db.close()
    }
  }
})
