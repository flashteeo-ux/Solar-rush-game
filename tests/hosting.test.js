import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../server/worker.js'
import { openDB } from '../server/sqlite.js'
const origin = 'https://solar-rush-game.vercel.app'
for (const path of ['/api/race', '/api/club']) {
  test('Only the exact configured frontend can contact ' + path, async (t) => {
    const env = { DB: openDB(), GAME_ORIGIN: origin }
    t.after(() => env.DB.close())
    const request = (source, method = 'POST', config = env) =>
      worker.fetch(
        new Request('https://worker.example' + path, {
          method,
          headers: { origin: source, 'Content-Type': 'application/json' },
          body: method === 'POST' ? JSON.stringify({ op: 'world', key: 'a'.repeat(64) }) : undefined
        }),
        config
      )
    assert.equal((await request(origin, 'OPTIONS')).status, 204)
    assert.equal((await request(origin, 'OPTIONS', {})).status, 403)
    const response = await request(origin)
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
    if (path === '/api/race') assert.equal((await response.json()).tour.length, 3)
    for (const bad of [origin + '.invalid', 'null', 'https://other.vercel.app']) {
      assert.equal((await request(bad, 'OPTIONS')).status, 403)
      assert.equal((await request(bad)).status, 403)
    }
  })
}
test('WebSocket origin matches the exact frontend or native game host', async () => {
  const request = (origin) =>
    worker.fetch(
      new Request('https://worker.example/api/live', { headers: { origin, Upgrade: 'websocket' } }),
      { GAME_ORIGIN: 'https://solar-rush-game.vercel.app' }
    )
  assert.equal((await request('https://other.vercel.app')).status, 403)
  await assert.rejects(request(origin), /WebSocketPair/)
  await assert.rejects(request('https://worker.example'), /WebSocketPair/)
})
