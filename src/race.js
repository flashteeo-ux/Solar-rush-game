import { tickModule } from './modules.js'
import { offset, fork, launchArc, altitude } from './storm.js'
import { resetFlux, tickFlux } from './flux.js'
import { prepareMode, advanceMode } from './modes.js'
import { grid, drive } from './ai.js'
import { tracks, makeCourse } from './course.js'

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const mix = (a, b, t) => a + (b - a) * t
export const lanes = [-6.75, 0, 6.75]
export const STEP = 1 / 120

function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Each encounter leaves an escape route and is identical on every retry.
export function layoutFor(variant, spec = tracks[variant]) {
  const difficulty = spec.difficulty ?? tracks[variant].difficulty ?? variant % 4
  const random = randomSequence(spec.seed)
  const layout = []
  let prevLane = 1
  for (let s = 104, i = 0; s < spec.length - 90; i++) {
    const lane = i === 0 ? 1 : (prevLane + (random() > 0.5 ? 1 : 2)) % 3
    const choices = [0, 1, 2].filter((a) => a !== lane)
    const walls = i === 0 ? [] : [choices[random() > 0.5 ? 0 : 1]]
    if (i >= 3 && (i + variant) % 4 === 0) walls.push(choices.find((a) => a !== walls[0]))
    // Avoid mandatory full-width crossings at short intervals.
    if (walls.length === 2 && Math.abs(lane - prevLane) === 2) walls.pop()
    layout.push({ s, lane, walls, pad: i % 3 !== 2 || walls.length === 2 })
    prevLane = lane
    s += Math.round(188 + random() * 46 - difficulty * 18)
  }
  if (!spec.stunts?.length) return layout
  // Keep the takeoff and landing zones clear. Consecutive boost strips
  // mark the ideal line when gravity flips halfway around a loop.
  const clear = layout.filter((e) =>
    spec.stunts.every(({ s, length }) => e.s < s - 50 || e.s > s + length + 60)
  )
  for (const { type, s, length } of spec.stunts) {
    if (type !== 'loop') continue
    for (const t of length > 340 ? [0.31, 0.69] : [0.5])
      clear.push({ s: Math.round(s + length * t), lane: 1, walls: [], pad: true })
  }
  return clear.sort((a, b) => a.s - b.s)
}

const pilot = (x, s) => ({
  x,
  s,
  v: 0,
  vx: 0,
  roll: 0,
  boost: false,
  finish: 0,
  impact: 0,
  immune: 0,
  cloak: 0,
  phase: 0,
  power: 0,
  duration: 0,
  cooldown: 0,
  padTimer: 0
})
// Solaris, Falcon, Titan. Speeds are m/s, response is the steering rate
// in s⁻¹, armour is the fraction of impact speed loss absorbed by the hull.
// Drain applies to manual turbo only. Pads give the full boost to each hull.
const handling = [
  { cruise: 87, turbo: 129, lateral: 20, response: 7.3, armour: 0, drain: 30 },
  { cruise: 85, turbo: 130, lateral: 22, response: 9, armour: 0, drain: 30 },
  { cruise: 88, turbo: 134, lateral: 18.8, response: 6.4, armour: 0.16, drain: 42 }
]
export class Race {
  constructor(variant, emit = () => {}, solo = false, geometry) {
    this.emit = emit
    this.track = tracks[variant]
    this.difficulty = this.track.difficulty ?? variant % 4
    this.variant = variant
    this.course = geometry?.course ?? makeCourse(variant)
    this.solo = solo
    this.chassis = 0
    this.layout = geometry ? geometry.layout.map((e) => ({ ...e })) : layoutFor(variant)
    this.reset()
  }
  reset() {
    this.player = pilot(0, 0)
    this.enemies = this.solo ? [] : grid(pilot)
    prepareMode(this)
    if (Number.isInteger(this.fluxStage)) resetFlux(this)
    this.trainingLevel = 0
    this.policy = []
    this.approaches = []
    this.segment = 0
    this.trained = false
    this.field = [this.player, ...this.enemies]
    this.energy = 65
    this.pads = this.hits = this.time = this.draft = 0
    this.maxSpeed = 0
    this.split = 0
    this.splitTimes = []
    this.replay = [0, 0]
    this.position = this.enemies.length + 1
    for (const e of this.layout) {
      if (e.broken) delete e.broken
      e.hit = false
      e.hitLane = null
      e.used = false
    }
  }

  move(r, dt) {
    const { dx, dy } = this.course(r.s)
    const ds = (r.v * dt) / Math.hypot(1, dx, dy)
    r.s += ds
    if (!r.finish && r.s >= this.track.length)
      r.finish = this.time - ((r.s - this.track.length) * dt) / ds
    r.x += r.vx * dt
    r.roll = mix(r.roll, clamp(-r.vx * 0.019, -0.35, 0.35), dt * 6)
    r.impact = Math.max(0, r.impact - dt)
    r.immune = Math.max(0, r.immune - dt)
    r.padTimer = Math.max(0, r.padTimer - dt)
  }
  separate(a, b) {
    if (altitude(a) > 2.55 || altitude(b) > 2.55 || a.cloak || b.cloak || a.finish || b.finish) return
    const ahead = a.s > b.s ? a : b,
      behind = ahead === a ? b : a
    const ds = ahead.s - behind.s,
      dx = ahead.x - behind.x
    if (ds > 6.6 || Math.abs(dx) > 4.85) return
    const reach = 4.85 * Math.sqrt(1 - (ds / 6.6) ** 2)
    const overlap = reach - Math.abs(dx)
    if (overlap <= 0) return
    if (a.name) a.contact = true
    if (b.name) b.contact = true
    if (ds > 4.65) {
      // A direct rear-end contact costs speed, never a free pass through
      // the hull. The following pilot can still steer into a clear lane.
      behind.s = ahead.s - 6.6 * Math.sqrt(1 - (dx / 4.85) ** 2)
      behind.v = Math.min(behind.v, ahead.v)
    } else {
      const side = Math.sign(dx) || 1
      const force = side * Math.min(8, overlap * 22)
      const left = side > 0 ? behind : ahead,
        right = side > 0 ? ahead : behind
      left.x = clamp((left.x + right.x - reach) * 0.5, -8.9, 8.9 - reach)
      right.x = left.x + reach
      ahead.vx += force
      behind.vx -= force
    }
  }

  hit(factor, kick, type) {
    const r = this.player
    if (r.immune > 0) return
    const { armour } = handling[this.chassis] ?? handling[0]
    r.v *= mix(factor, 1, armour)
    r.vx = kick
    r.boost = false
    r.driftCharge = r.driftTime = r.driftPower = 0
    r.drifting = false
    r.immune = 1.0
    r.impact = 0.38
    this.hits++
    this.emit('hit', type)
  }

  step(dt, { module = 0, steer = 0, boost = false, brake = false, drift = false } = {}) {
    const r = this.player
    if (r.finish || this.knockedOut) return
    const hull = handling[this.chassis] ?? handling[0]
    tickModule(this, module)
    this.time += dt
    if (!this.solo)
      for (let i = 0; i < this.enemies.length; i++) drive(this, this.enemies[i], i, dt, lanes)
    const draft =
      !this.solo &&
      !altitude(r) &&
      this.enemies.some((o) => o.s - r.s > 6 && o.s - r.s < 35 && Math.abs(o.x - r.x) < 2.8)
    this.draft = draft ? Math.min(1, this.draft + dt * 3) : Math.max(0, this.draft - dt * 4)
    // Store drift state on the pilot so the server can resume at any input boundary.
    const oldBoost = r.boost
    if (brake || r.impact > 0) r.driftCharge = r.driftTime = r.driftPower = 0
    if (!drift && r.driftCharge) {
      const power = r.driftCharge
      if (power + 1e-9 >= 0.1 && !r.driftTime) {
        r.driftTime = 0.28 + power * 1.32
        r.driftPower = power
        this.emit('driftBoost', Math.round(power * 100))
      }
      r.driftCharge = 0
    }
    const burst = r.driftTime > 0
    if (burst) r.driftTime = Math.max(0, r.driftTime - dt)
    const manual =
      boost &&
      !burst &&
      !brake &&
      r.impact <= 0 &&
      (r.power === 9 || this.energy > (oldBoost ? 0.02 : 5)) &&
      r.padTimer <= 0
    r.boost = (manual || burst || r.padTimer > 0) && !brake && r.impact <= 0
    if (!this.solo && this.segment < this.layout.length) {
      const sample = (this.approaches[this.segment] ??= { boost: 0, frames: 0 })
      sample.frames++
      if (manual) sample.boost++
      if (r.s > this.layout[this.segment].s + 6) this.segment++
    }
    if (r.boost && !oldBoost && manual) this.emit('boost')
    this.energy = clamp(
      this.energy + dt * (manual && r.power !== 9 ? -hull.drain : 3 + this.draft * 10),
      0,
      100
    )
    const target = brake
      ? 40
      : burst
        ? hull.turbo + 18 * r.driftPower
        : r.boost
          ? hull.turbo
          : hull.cruise + 4 * this.draft
    const rate = brake ? 3.5 : r.boost ? 3.75 : r.v > hull.cruise ? 1.65 : 1.22
    r.v = mix(r.v, target, rate * dt)
    this.maxSpeed = Math.max(this.maxSpeed, r.v * 3.6)
    const slope = this.course(r.s + 3).dx - this.course(r.s - 3).dx
    const centrifugal = (slope / 6) * r.v * r.v * (0.45 + this.difficulty * 0.055)
    if (r.power === 11 && Math.abs(steer) < 0.05) {
      const next = this.layout.find((e) => e.s >= r.s - 4)
      if (next) steer = (lanes[next.lane] - r.x - r.vx * 0.12) * 0.32
    }
    const axis = clamp(steer, -1, 1)
    // A loose tail carries momentum on bends. Countersteering still bites.
    const airborne =
      altitude(r) > 0 ||
      this.track.stunts?.some(
        (a) => a.type !== 'loop' && r.s > a.s + a.length * 0.18 && r.s < a.s + a.length * 0.82
      )
    const slip = clamp((Math.abs(slope) - 0.003) * 85, 0, 1) * clamp((r.v - 74) / 50, 0, 1)
    // Let the tail carry sideways speed until release. Countersteering stays responsive.
    r.drifting =
      drift && !brake && !airborne && !r.impact && (Math.abs(axis) > 0.08 || Math.abs(r.vx) > 1)
    if (r.drifting && !burst && Math.abs(r.vx) > 1) {
      r.driftCharge = Math.min(1, (r.driftCharge || 0) + dt / 1.5)
      if (!manual) this.energy = Math.min(100, this.energy + dt * 20)
    } else if (r.driftCharge && (!r.drifting || airborne)) r.driftCharge = 0
    const sliding = r.drifting && axis * r.vx >= 0
    const grip = sliding
      ? Math.abs(axis) < 0.04
        ? 0.19
        : 0.82
      : airborne
        ? 0.73
        : axis * r.vx < 0
          ? 1
          : 1 - slip * 0.12
    const correction = axis * r.vx < 0 ? 1.38 : Math.abs(axis) < 0.04 ? 1.24 : 1.08
    r.vx +=
      dt *
      ((axis * hull.lateral * (r.drifting ? 1.26 : 1) - r.vx) *
        hull.response *
        grip *
        (r.power === 8 ? 1.6 : 1) *
        (r.impact > 0 ? 1 : correction) -
        centrifugal * (r.power === 8 ? 0.25 : 1))
    this.move(r, dt)
    if (r.drifting) r.roll += dt * clamp(-r.vx * 0.13, -1.5, 1.5)
    r.roll += dt * clamp(-r.vx * 0.035 * slip - slope * r.v * 0.14, -0.83, 0.83)
    if (Math.abs(r.x) > 8.92) {
      const sign = Math.sign(r.x)
      r.x = sign * 8.91
      if (r.power === 10) r.vx = -sign * 15
      else this.hit(0.69, -sign * 12, 'Bande')
      r.vx = sign * Math.min(-1, sign * r.vx)
    }
    for (const encounter of this.layout) {
      const delta = encounter.s - r.s
      if (delta > 9) break
      if (delta < -10 || altitude(r) > 2.55) continue
      if (
        (this.rule === 'storm' || this.rule === 'extreme') &&
        !encounter.used &&
        fork(encounter) >= 0 &&
        Math.abs(r.x - lanes[fork(encounter)]) < 2.85
      ) {
        encounter.used = true
        this.energy = Math.min(100, this.energy + 45)
        if (boost && !brake) launchArc(this, encounter)
        if (this.extra?.front) r.padTimer = Math.max(2, r.padTimer)
        this.emit('capacitor')
      }
      if (
        encounter.pad &&
        !encounter.used &&
        (r.power === 5 || Math.abs(r.x - lanes[encounter.lane]) < 2.85)
      ) {
        encounter.used = true
        r.padTimer = Math.max(r.padTimer, r.power === 13 ? 1.72 : 0.86)
        this.energy = Math.min(100, this.energy + (r.power === 13 ? 60 : 30))
        this.pads++
        this.emit('pad')
      }
      if (!r.phase && !encounter.hit && Math.abs(delta) < 3.7) {
        for (const lane of encounter.walls) {
          const x = lanes[lane] + (this.rule === 'storm' ? offset(encounter, this.time) : 0)
          if (Math.abs(r.x - x) < 3.65) {
            encounter.hit = true
            encounter.hitLane = lane
            if (this.rule === 'storm' && r.boost) {
              this.extra.breaks++
              encounter.broken = this.time
              this.emit('breach')
              break
            }
            this.hit(0.4, (x === 0 ? (r.x >= 0 ? 1 : -1) : -Math.sign(x)) * 12, 'Barriere')
            break
          }
        }
      }
    }
    if (!this.solo)
      for (let i = 0; i < this.field.length; i++)
        for (let j = i + 1; j < this.field.length; j++) this.separate(this.field[i], this.field[j])
    this.position = this.solo
      ? 1
      : 1 + this.enemies.filter((o) => (o.finish ? !r.finish || o.finish < r.finish : o.s > r.s)).length
    if (this.rule !== 'classic') {
      advanceMode(this, dt, steer, brake, slope)
      if (this.knockedOut) return
    }
    if (r.s >= (this.track.length * (this.split + 1)) / 4 && this.split < 3) {
      this.splitTimes.push(this.time)
      this.emit('split', this.split++)
    }
    if (this.flux) tickFlux(this, dt)
    if (r.finish) this.emit('finish')
  }
}
