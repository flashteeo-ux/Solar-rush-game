import { Race, clamp, lanes, mix } from './race.js'

// Two police craft have independent engines. The interceptor shadows the
// player's lane, the faster patrol takes the safest route through each gate.
function pursuit(g, dt) {
  const p = g.player
  let contact = false
  for (const [i, cop] of g.enemies.entries()) {
    if (cop.finish) continue
    const gap = p.s - cop.s
    const row = g.layout.find((r) => r.s > cop.s - 5)
    const pinned = row && row.walls.length && row.s - cop.s < 78
    const wave = Math.sin(g.time * (0.65 + 0.1 * i) + g.track.seed)
    const target = p.cloak
      ? row
        ? lanes[row.lane]
        : 0
      : pinned
        ? lanes[row.lane]
        : clamp(p.x + (i ? 1.3 : 3) * wave, -8, 8)
    cop.vx = mix(cop.vx, clamp((target - cop.x) * 2.2, -17, 17), dt * 7)
    // An overtake by more than a car length triggers the next pursuit.
    const pace = (i ? 99 : 92) + g.difficulty + 6 * wave
    cop.boost = gap > 38 && wave > -0.3
    const desired = Math.min(pursuitSpeed(p.v, gap), cop.boost ? 128 : pace)
    cop.v = mix(cop.v, desired, dt * 2)
    g.move(cop, dt)
    cop.x = clamp(cop.x, -8.8, 8.8)
    if (
      row &&
      Math.abs(row.s - cop.s) < 4 &&
      !cop.immune &&
      row.walls.some((k) => Math.abs(cop.x - lanes[k]) < 3.65)
    ) {
      cop.v *= 0.52
      cop.impact = 0.35
      cop.immune = 1
    }
    const ds = cop.s - p.s
    const dx = Math.abs(cop.x - p.x)
    // Hide a police craft passing through the chase camera.
    cop.out = ds < 6 && dx < 4.9
    if (!p.cloak && Math.abs(ds) < 15 && dx < 5.2) contact = true
  }
  const gain = contact ? (p.boost ? -18 : 28) : -8
  g.lock = clamp(g.lock + dt * gain, 0, 100)
  return g.lock >= 100
}
function pursuitSpeed(speed, gap) {
  return clamp(speed + (gap + 9) * 1.7, 28, 134)
}

export function makeChase(type, index, emit, previous) {
  if (!['relay', 'pursuit'].includes(type)) throw new RangeError('Unbekannter Rennmodus')
  const g = new Race(index, emit, true)
  g.chase = type
  g.pursuit = type === 'pursuit'
  const carry = !g.pursuit && previous?.chase === 'relay' && previous.player.finish && !previous.caught
  // Capture numbers only, never the previous course instance or its replay.
  const leg = carry ? previous.leg + 1 : 1
  const metres = carry ? previous.metres + previous.track.length : 0
  const bank = carry ? Math.min(6, previous.remaining) : 0
  const allowance = g.track.length / (4 * Math.min(118, 103 + (leg - 1) * 2))
  const reset = g.reset.bind(g)
  const step = g.step.bind(g)
  g.reset = () => {
    reset()
    g.leg = leg
    g.metres = metres
    g.remaining = allowance + 1.3 + bank
    g.lock = 0
    g.caught = false
    if (g.pursuit) {
      g.enemies = [
        { ...g.player, name: 'Abfangjäger', s: 72, x: 6, kit: 1 },
        { ...g.player, name: 'Streife', s: -52, x: -6, kit: 2 }
      ]
      g.field = [g.player, ...g.enemies]
    }
  }
  g.step = (dt, cmd) => {
    if (g.caught || g.player.finish) return
    const oldPads = g.pads,
      oldSplit = g.split
    // A timeout can end a run in the very tick it would cross the line.
    if (!g.pursuit && g.remaining < dt) dt = Math.max(0, g.remaining)
    step(dt, cmd)
    if (g.pursuit) {
      if (g.player.finish || !pursuit(g, dt)) return
    } else {
      g.remaining = Math.max(0, g.remaining - dt)
      if (g.player.finish) return
      if (g.remaining <= 0 && g.pads === oldPads && g.split === oldSplit) {
        g.caught = true
        g.emit('caught')
        return
      }
      g.remaining += (g.pads - oldPads) * 0.5 + (g.split - oldSplit) * allowance
      return
    }
    g.caught = true
    g.emit('caught')
  }
  g.reset()
  return g
}

export function chaseStatus(g) {
  return g.pursuit
    ? 'Polizei · ' + Math.floor(g.lock) + ' %'
    : 'Etappe ' + g.leg + ' · ' + g.remaining.toFixed(1).replace('.', ',') + ' s'
}
export function chaseSummary(g) {
  const total =
    ((g.metres + Math.min(g.player.s, g.track.length)) / 1000).toFixed(2).replace('.', ',') + ' km'
  if (g.pursuit)
    return (
      total +
      ' · ' +
      (g.player.finish || g.time).toFixed(2).replace('.', ',') +
      ' s · ' +
      g.pads +
      ' Turbofelder'
    )
  const bonus = Math.min(6, g.remaining).toFixed(1).replace('.', ',')
  return 'Etappe ' + g.leg + ' · ' + total + (g.caught ? '' : ' · +' + bonus + ' s Startbonus')
}
