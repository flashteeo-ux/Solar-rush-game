import test from 'node:test'
import assert from 'node:assert/strict'
import { readGuide } from '../src/guide.js'
import { Race, lanes } from '../src/race.js'
import { tracks } from '../src/course.js'
import { validateProfile } from '../src/profile.js'
import { DriveWindow } from '../src/netstate.js'
import { raceLink, superseded } from '../src/link.js'
import { setupInput } from '../src/input.js'

test('Course guide shows the actual usable lanes on every course without mutating the layout', () => {
  for (let id = 0; id < tracks.length; id++) {
    const game = new Race(id)
    const original = structuredClone(game.layout)
    game.player.v = 100
    for (const e of game.layout) {
      game.player.s = e.s - 0.5
      const info = readGuide(game)
      assert.equal(info.distance, 1)
      for (const i of e.walls) assert.equal(info.cells[i], 'wall')
      assert.equal(info.cells[e.lane], e.pad ? 'pad' : 'clear')
    }
    assert.deepEqual(game.layout, original)
  }
})
test('Guide respects gold forks, phase, overflight, used pads and race end', () => {
  const g = new Race(0)
  g.rule = 'extreme'
  g.layout = [{ s: 65, lane: 2, walls: [0], pad: true }]
  Object.assign(g.player, { s: 10, x: lanes[0], v: 100 })
  assert.deepEqual(readGuide(g).cells, ['wall', 'gold', 'pad'])
  assert.equal(readGuide(g).danger, true)
  g.player.phase = 3
  assert.equal(readGuide(g).danger, false)
  g.player.x = 0
  assert.equal(readGuide(g).position, 50)
  g.player.arcStart = 0
  g.player.arcEnd = 130
  assert.equal(readGuide(g), null)
  g.player.arcEnd = 0
  g.layout[0].used = true
  assert.deepEqual(readGuide(g).cells, ['wall', 'clear', 'clear'])
  g.spectator = true
  assert.equal(readGuide(g), null)
  g.spectator = false
  g.player.finish = 53
  assert.equal(readGuide(g), null)
  assert.equal(validateProfile({}).guidance, true)
  assert.equal(validateProfile({ guidance: false }).guidance, false)
})
test('Link budgets shorten for stable links and allow for high jitter', () => {
  const w = new DriveWindow()
  assert.equal(w.deadline(), 1300)
  for (let i = 0; i < 12; i++) w.receive(w.send(1), 42, i, 0)
  assert.equal(w.deadline(), 520)
  for (let i = 0; i < 12; i++) w.receive(w.send(1), i % 2 ? 380 : 790, i, 0)
  assert.ok(w.deadline() > 1300 && w.deadline() <= 2500)
})
test('Silent handshake recovers, late previews never acknowledge, explicit exit discards pending drives', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let ws,
    now = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.property(
    globalThis,
    'WebSocket',
    class {
      readyState = 0
      constructor() {
        ws = this
      }
      send() {}
      close() {
        this.readyState = 3
      }
    }
  )
  Object.defineProperty(globalThis, 'location', {
    value: new URL('https://localhost/'),
    configurable: true
  })
  t.after(() => delete globalThis.location)
  const link = raceLink()
  link.connect()
  const stale = ws
  t.mock.timers.tick(4200)
  assert.equal(stale.readyState, 3)
  now = 4900
  assert.equal(link.send({}), null)
  assert.notEqual(ws, stale)
  ws.readyState = 1
  ws.onopen()
  const a = link.send({}, 600),
    b = link.send({}, 600)
  stale.onerror()
  ws.onmessage({ data: JSON.stringify({ seq: 2, preview: { tick: 18 } }) })
  t.mock.timers.tick(601)
  assert.equal(await a, superseded)
  assert.equal(await b, null)
  link.connect()
  ws.readyState = 1
  const c = link.send({})
  link.close()
  assert.equal(await c, superseded)
})
test('Short steering and boost presses reach the next simulation tick once', (t) => {
  const event = {}
  const target = {
    addEventListener: (k, fn) => {
      event[k] = fn
    },
    querySelectorAll: () => [],
    getElementById: () => ({ hidden: true })
  }
  for (const key of ['window', 'document']) {
    Object.defineProperty(globalThis, key, { value: target, configurable: true })
    t.after(() => delete globalThis[key])
  }
  const input = setupInput(
    () => {},
    () => true
  )
  for (const code of ['KeyD', 'ShiftLeft']) {
    event.keydown({ code, target: {}, preventDefault() {} })
    event.keyup({ code })
  }
  assert.equal(input.read().steer, 1)
  assert.equal(input.read().boost, true)
  input.consume()
  assert.equal(input.read().steer, 0)
  assert.equal(input.read().boost, false)
  event.keydown({ code: 'Space', target: {}, preventDefault() {} })
  assert.equal(input.read().drift, true)
  assert.equal(input.read().boost, false)
  input.consume()
  event.keyup({ code: 'Space' })
  assert.ok(!input.read().drift)
})
