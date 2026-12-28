import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { slideStatus, paintSlide, flankWarnings } from '../src/guide.js'
import { setupInput } from '../src/input.js'
import { releaseSlide, chargeSlide } from '../src/drift.js'
import { driftFX } from '../src/drift-fx.js'
import { makeCourse, tracks } from '../src/course.js'
import { flightPath } from '../src/flight.js'

test('Closing and alongside warnings are independent and respect hidden pilots online', () => {
  const g = {
    time: 2,
    online: {},
    solo: true,
    player: { s: 100, x: 0, v: 100 },
    enemies: [
      { s: 83, x: -5, v: 120 },
      { s: 103, x: 6, v: 100 }
    ]
  }
  assert.equal(flankWarnings(g), 1 | (2 << 2))
  g.enemies[0].v = 90
  assert.equal(flankWarnings(g), 2 << 2)
  g.enemies.push({ s: 99, x: -4, v: 85 }, { s: 80, x: -5, v: 128 })
  assert.equal(flankWarnings(g), 2 | (2 << 2))
  g.enemies[1].cloak = 20
  g.enemies[2].out = true
  g.enemies[3].finish = 10
  assert.equal(flankWarnings(g), 0)
  g.enemies[1].cloak = 0
  g.spectator = true
  assert.equal(flankWarnings(g), 0)
  g.spectator = false
  Object.assign(g.player, { arcStart: 50, arcEnd: 150 })
  assert.equal(flankWarnings(g), 0)
})

test('Drift cues match physics thresholds, fire once and show remaining boost time', () => {
  const p = { drifting: true }
  const box = { dataset: {}, classList: { toggle() {} } }
  const meter = { parentElement: box, dataset: {}, children: [{}, { style: {} }] }
  const button = { classList: box.classList, style: { setProperty() {} } }
  const paint = () => paintSlide(meter, button, p)
  for (let i = 0; i < 17; i++) chargeSlide(p, 1 / 120)
  assert.equal(slideStatus(p).label, 'Drift 9 %')
  assert.equal(paint(), undefined)
  chargeSlide(p, 1 / 120)
  assert.equal(paint(), 'slideReady')
  assert.equal(paint(), undefined)
  for (let i = 18; i < 180; i++) chargeSlide(p, 1 / 120)
  assert.equal(paint(), 'slideFull')
  assert.equal(paint(), undefined)
  assert.ok(releaseSlide(p))
  p.drifting = false
  paint()
  assert.equal(meter.children[0].textContent, 'Boost 1,6 s')
  p.driftTime *= 0.5
  assert.equal(slideStatus(p).fill, 0.5)
  p.driftTime = 0
  paint()
  assert.ok(meter.hidden)
})

test('Drift on gamepad works with either stick pull or D-pad down without firing', (t) => {
  const pad = {
    connected: true,
    axes: [0.8, 0, 0, 0.8],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false }))
  }
  const target = {
    addEventListener() {},
    querySelectorAll: () => [],
    getElementById: () => ({ hidden: true })
  }
  for (const key of ['window', 'document']) {
    Object.defineProperty(globalThis, key, { value: target, configurable: true })
    t.after(() => delete globalThis[key])
  }
  navigator.getGamepads = () => [pad]
  t.after(() => delete navigator.getGamepads)
  const input = setupInput(
    () => {},
    () => true
  )
  assert.ok(input.read().drift && input.read().steer > 0)
  assert.ok(!input.read().fire)
  pad.axes[3] = 0
  assert.ok(!input.read().drift)
  pad.buttons[13].pressed = true
  assert.ok(input.read().drift && !input.read().brake)
})

test('Drift trail samples a loop exit six times per pilot and expires without extra draws', () => {
  const scene = new Scene()
  const draw = driftFX(scene)
  const { course } = flightPath(makeCourse(4), tracks[4])
  const pilot = { s: 825, x: 0, vx: 0, drifting: true }
  const race = {
    time: 8,
    enemies: [
      { ...pilot, x: 6 },
      { ...pilot, cloak: 1 }
    ]
  }
  let samples = 0
  const paint = () =>
    draw(
      race,
      pilot,
      (s) => {
        samples++
        return course(s)
      },
      { domElement: { height: 720 } },
      false
    )
  paint()
  assert.equal(samples, 12)
  const points = scene.children[0]
  assert.equal(points.geometry.drawRange.count, 112)
  const positions = points.geometry.attributes.position
  for (let i = 0; i < 112; i++) assert.ok(positions.getY(i) > course(820).y)
  pilot.drifting = race.enemies[0].drifting = false
  race.time += 0.3
  paint()
  assert.equal(points.visible, false)
  assert.equal(samples, 12)
})
