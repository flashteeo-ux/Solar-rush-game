import { cancelSlide } from '../src/drift.js'
// All times use the shared 120 Hz race clock. Each pilot owns one versioned
// snapshot. Shots are immutable and consumed by the defender's simulation.
export function arsenal() {
  return {
    ammo: 3,
    ready: 0,
    shieldEnd: 0,
    recharge: 0,
    pads: 0,
    shots: [],
    events: [],
    aim: {},
    blocks: 0,
    dodges: 0,
    received: 0,
    fired: 0,
    protectedUntil: 0,
    landed: {}
  }
}
// One immutable decoded copy per recent opponent. The DB string must
// match exactly. A pilot always advances a fresh private copy of its own state.
const recent = new Map()
function opponentState(r) {
  const cached = recent.get(r.id)
  if (cached?.sim === r.sim) return cached.state
  const state = JSON.parse(r.sim)
  if (recent.size >= 1024) recent.delete(recent.keys().next().value)
  recent.set(r.id, { sim: r.sim, state })
  return state
}
export function opponents(rows, id, now, squad = false) {
  const own = squad ? rows.findIndex((r) => r.id === id) % 2 : -1
  return rows
    .filter((r, i) => i % 2 !== own && r.id !== id && (r.sim || r.bot))
    .map((r) => {
      const state = r.state ?? (r.state = opponentState(r))
      return {
        id: r.id,
        tick: r.tick,
        player: state.player,
        arsenal: state.arsenal,
        active: !r.finish && now - r.stamp < 1800
      }
    })
}
export function fight(g, id, tick, wall, cmd, others, threats = others) {
  const c = g.arsenal,
    p = g.player
  if (g.pads > c.pads) {
    c.ammo = Math.min(4, c.ammo + g.pads - c.pads)
    c.pads = g.pads
  }
  if (cmd & 2048 && tick >= c.recharge) {
    c.shieldEnd = tick + 144
    c.recharge = c.shieldEnd + 600
  }
  p.shield = Math.max(0, (c.shieldEnd - tick) / 120)
  // Keep launch records longer than the maximum permitted connection gap.
  while (c.shots.length && c.shots[0].end < tick - 1320) c.shots.shift()
  while (c.events.length && c.events[0].tick < tick - 360) c.events.shift()
  for (const r of threats) {
    for (const shot of r.arsenal.shots) {
      if (shot.target !== id || tick < shot.end - 42 || tick > shot.end) continue
      c.aim[shot.key] ??= p.x
      if (tick !== shot.end) continue
      const x = c.aim[shot.key]
      delete c.aim[shot.key]
      let kind = 'missileHit'
      if (p.cloak) {
        kind = 'dodge'
        c.dodges++
      } else if (p.power === 6 || p.shield || tick < c.protectedUntil) {
        kind = 'block'
        c.blocks++
      } else if (Math.abs(p.x - x) > 3.1) {
        kind = 'dodge'
        c.dodges++
      } else {
        c.received++
        c.landed[r.id] = (c.landed[r.id] || 0) + 1
        c.protectedUntil = tick + 96
        p.v *= g.chassis === 2 ? 0.66 : 0.55
        p.impact = 0.43
        p.padTimer = 0
        cancelSlide(p)
        p.boost = false
      }
      c.events.push({ key: shot.key, owner: r.id, kind, s: p.s, x, tick })
    }
  }
  if (!(cmd & 1024) || !c.ammo || tick < c.ready || p.impact || wall - tick > 120) return
  let best = Infinity,
    target
  for (const r of others) {
    if (r.player.cloak || !r.active || Math.abs(r.tick - tick) > 120) continue
    const gap = r.player.s + (r.player.v * (tick - r.tick)) / 120 - p.s
    if (gap < -4 || gap > 240) continue
    const cost = Math.abs(gap) + Math.abs(p.x - r.player.x) * 2
    if (cost < best) {
      best = cost
      target = r.id
    }
  }
  if (!target) return
  c.ammo--
  c.fired++
  c.ready = tick + 180
  c.shots.push({ key: id + '-' + tick, owner: id, target, s: p.s, x: p.x, start: tick, end: wall + 168 })
}
