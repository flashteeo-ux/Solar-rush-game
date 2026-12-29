import test from 'node:test'
import assert from 'node:assert/strict'
import { raceApi } from '../server/api.js'
import { bindRaceSocket } from '../server/socket.js'
import { openDB } from '../server/sqlite.js'

class Client extends EventTarget {
  readyState = 1
  request(body, seq = 1) {
    return new Promise((resolve) => {
      this.send = (frame) => resolve(JSON.parse(frame))
      this.close = (code) => resolve({ close: code })
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ seq, body }) }))
    })
  }
}

test('Spectator stream needs no slot, omits private driver data and cannot switch roles or rooms', async (t) => {
  const db = openDB()
  t.after(() => db.close())
  const key = '1'.repeat(64)
  const now = Date.now() - 8000
  const { code, id } = await raceApi(db, { op: 'create', key, kit: 0, track: 0, rockets: true }, now)
  await raceApi(db, { op: 'join', key: '2'.repeat(64), code, kit: 0 }, now + 10)
  const { start } = await raceApi(db, { op: 'go', key, code, fill: false }, now + 20)
  const drive = { op: 'drive', code, key, from: 0, inputs: [100, 100] }
  const state = await raceApi(db, drive, start + 100)
  assert.ok(state.snapshot)
  for (const change of [{ op: 'drive' }, { code: 'OTHER2' }, { key: '3'.repeat(64) }]) {
    const client = new Client()
    bindRaceSocket(client, db)
    const watch = { op: 'watch', code, key }
    const response = await client.request(watch)
    assert.equal(response.status, 200)
    assert.equal(response.result.spectator, true)
    assert.equal(response.result.players.length, 2)
    assert.equal(response.result.snapshot, undefined)
    const pilot = response.result.players.find((p) => p.id === id)
    assert.ok(pilot.p && pilot.arsenal)
    assert.equal(pilot.arsenal.ammo, undefined)
    assert.equal((await client.request({ ...watch, ...change }, 2)).close, 1008)
  }
})
