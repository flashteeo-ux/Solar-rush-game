import { Race, clamp, mix } from './race.js'
export const blocks = Array.from({ length: 144 }, (_, i) => ({
  x: 80 * (i % 12) - 440,
  z: 80 * Math.floor(i / 12) - 440,
  h: 30 + Math.floor(60 * (1 + Math.sin(i * 381.77))),
  w: 13 + ((i * 7) % 9)
}))
export const beacons = [
  [0, 30, -160],
  [160, 49, -240],
  [320, 86, -320],
  [400, 108, -80],
  [240, 44, 160],
  [320, 70, 400],
  [80, 105, 320],
  [-160, 32, 240],
  [-400, 87, 320],
  [-320, 110, 0],
  [-240, 64, -240],
  [-80, 42, -400]
]
export function compass(g) {
  const { player: p } = g
  let distance = Infinity,
    angle,
    dy
  for (const [i, [x, y, z]] of beacons.entries()) {
    if (g.found.has(i)) continue
    const d = Math.hypot(p.x - x, g.y - y, g.z - z)
    if (d < distance) {
      distance = d
      angle = Math.atan2(x - p.x, g.z - z) - g.yaw
      dy = y - g.y
    }
  }
  if (!isFinite(distance)) return 'Nova City · Alle Ringe gefunden'
  return (
    '↑↗→↘↓↙←↖'[((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8] +
    ' ' +
    Math.round(distance) +
    ' m · ' +
    (Math.abs(dy) < 6 ? 'Höhe halten' : dy > 0 ? 'Steigen' : 'Sinken')
  )
}
export function freeFlight(emit) {
  const g = new Race(3, emit, true),
    reset = g.reset.bind(g)
  g.free = true
  g.reset = () => {
    reset()
    g.found = new Set()
    Object.assign(g, { y: 30, z: 0, yaw: 0, vy: 0, energy: 100 })
  }
  g.step = (dt, { steer = 0, brake = false, boost = false } = {}) => {
    const p = g.player
    g.time += dt
    p.impact = Math.max(0, p.impact - dt)
    p.boost = !!boost && !brake
    p.roll = mix(p.roll, -steer * 0.57, dt * 5)
    g.yaw -= p.roll * dt * 3.35
    p.v = mix(p.v, brake ? 16 : boost ? 64 : 39, dt * 2.4)
    g.vy = mix(g.vy, brake ? -26 : boost ? 26 : 0, dt * 4)
    const x = p.x + Math.sin(g.yaw) * p.v * dt,
      z = g.z - Math.cos(g.yaw) * p.v * dt,
      y = clamp(g.y + g.vy * dt, 4, 175)
    const block = blocks[Math.floor((x + 480) / 80) + 12 * Math.floor((z + 480) / 80)]
    if (
      Math.max(Math.abs(x), Math.abs(z)) > 480 ||
      (block &&
        y < block.h + 2 &&
        Math.abs(x - block.x) < block.w + 3 &&
        Math.abs(z - block.z) < block.w + 3)
    ) {
      if (!p.impact) {
        g.hits++
        g.emit('hit', 'Kurswechsel')
      }
      p.impact = 0.45
      p.v = 6
      g.yaw += Math.PI
      g.vy = Math.max(0, g.vy)
      return
    }
    p.x = x
    g.z = z
    g.y = y
    p.s += p.v * dt
    for (let i = 0; i < beacons.length; i++) {
      if (g.found.has(i)) continue
      const [u, v, w] = beacons[i]
      if (Math.hypot(x - u, z - w, y - v) < 10) {
        g.found.add(i)
        g.emit('ring', g.found.size)
      }
    }
  }
  g.reset()
  return g
}
