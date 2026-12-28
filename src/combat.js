import { cancelSlide } from './drift.js'
// Offline arcade combat. Track coordinates keep missiles on the same ribbon as
// the racers, including upside down sections. Everything runs on race ticks.
const maxAmmo = 4
const reload = 1.25
const shieldDuration = 1.2
const recharge = 5
const clip = (n, a, b) => Math.max(a, Math.min(b, n))
const remaining = (v, dt) => (v <= dt + 1e-9 ? 0 : v - dt)

function viable(g, pilot) {
  return (
    !pilot.cloak &&
    !pilot.finish &&
    !pilot.shield &&
    !pilot.immune &&
    !pilot.impact &&
    g.time >= pilot.protectedUntil &&
    !g.combat.shots.some((shot) => shot.target === pilot)
  )
}

function acquire(g, owner) {
  let best = null
  let score = Infinity
  for (const pilot of g.enemies) {
    if (g.rule === 'squad' && pilot.team === owner.team) continue
    const gap = pilot.s - owner.s
    if (gap < 5 || gap > 240 || !viable(g, pilot)) continue
    const cost = gap + Math.abs(owner.x - pilot.x) * 2.5
    if (cost < score) {
      best = pilot
      score = cost
    }
  }
  return best
}

export function initCombat(g) {
  if (g.solo || g.online || g.cup || g.daily || g.custom) {
    delete g.combat
    return
  }
  const state = (g.combat = {
    ammo: 3,
    cooldown: 0,
    charge: 1,
    shield: 0,
    incoming: null,
    target: null,
    shots: [],
    explosions: [],
    hits: 0,
    blocks: 0,
    dodges: 0,
    received: 0,
    fired: 0,
    pads: g.pads,
    wave: 0,
    nextWave: 1.6,
    nextThreat: 2.6
  })
  for (const pilot of g.field) {
    pilot.shield = 0
    pilot.protectedUntil = 0
    pilot.evadeUntil = 0
    pilot.launchAt = 0
    pilot.defendAt = 0
  }
  state.target = acquire(g, g.player)
}

// Missiles approach on a timed arc, so a nearby rival never gets a zero-warning hit.
// Lateral guidance freezes near impact. Steering across a lane can then evade a shot.
function launch(g, owner, target) {
  const c = g.combat
  const gap = target.s - owner.s
  const incoming = target === g.player
  const duration = incoming ? 1.02 + gap / 520 : 0.41 + gap / 275
  const shot = {
    owner,
    target,
    s: owner.s + 2.4,
    x: owner.x,
    v: owner.v,
    vx: 0,
    duration,
    remaining: duration,
    aim: target.x,
    release: incoming ? 0.42 : Math.min(0.27, duration * 0.4)
  }
  c.shots.push(shot)
  if (incoming) {
    c.incoming = duration
    g.emit('lock')
  }
  if (owner === g.player) {
    c.fired++
    c.ammo--
    c.cooldown = reload
    g.emit('fire')
  } else {
    owner.launchAt = g.time + 4.6
  }
  if (!incoming && !target.defendAt && duration > 0.55) {
    // Avoid perfect counterplay. The response pattern is reproducible on restart.
    const reaction = (c.fired * 37 + c.wave * 17 + Math.round(target.skill * 71)) % 100
    const chance = g.skill === 'rookie' ? 16 : g.skill === 'elite' ? 44 : 27
    if (reaction < chance + target.skill * 24) shot.defense = reaction < 8 ? 'shield' : 'evade'
  }
}

function rivalFire(g) {
  const c = g.combat
  if (g.time < c.nextWave) return
  c.nextWave = g.time + 0.79
  c.wave++
  const ready = (p) => !p.finish && !p.impact && g.time >= p.launchAt
  if (g.time >= c.nextThreat && viable(g, g.player) && g.track.length - g.player.s > 115) {
    let source = null
    let best = Infinity
    for (const p of g.enemies) {
      if (g.rule === 'squad' && p.team === g.player.team) continue
      const gap = g.player.s - p.s
      if (!ready(p) || gap < 6 || gap > (g.skill === 'rookie' ? 180 : 420)) continue
      const cost = gap + Math.abs(p.x - g.player.x) * 3
      if (cost < best) {
        best = cost
        source = p
      }
    }
    if (source) {
      launch(g, source, g.player)
      c.nextThreat = g.time + (g.skill === 'rookie' ? 8.5 : g.skill === 'elite' ? 4.3 : 6.1)
      return
    }
  }
  // Let the pack battle for position even when the player is last.
  for (let k = 0; k < g.enemies.length; k++) {
    const p = g.enemies[(k + c.wave * 5) % g.enemies.length]
    if (!ready(p) || Math.abs(p.s - g.player.s) > 280) continue
    const target = acquire(g, p)
    if (target) {
      launch(g, p, target)
      break
    }
  }
}

function impact(g, shot) {
  const { owner, target: p } = shot
  const c = g.combat
  const local = p === g.player
  const miss = p.cloak || Math.abs(p.x - shot.x) > 3.05
  if (p.finish) return
  if (miss) {
    if (local) {
      c.dodges++
      g.emit('dodge')
    }
    return
  }
  const blocked = !!(p.shield || p.immune)
  c.explosions.push({ s: p.s, x: p.x, age: 0, duration: 0.6, blocked })
  if (blocked) {
    if (local && p.shield) {
      c.blocks++
      g.emit('block')
    }
    return
  }
  p.protectedUntil = g.time + 2.1
  if (g.rule === 'squad') g.frags[owner.team]++
  p.impact = 0.42
  p.immune = 0.85
  p.boost = false
  p.padTimer = 0
  cancelSlide(p)
  p.v *= local ? (g.chassis === 2 ? 0.73 : 0.62) : 0.44
  if (local) {
    c.received++
    g.hits++
    g.emit('missileHit')
  } else if (owner === g.player) {
    c.hits++
    g.emit('strike', p.name)
  }
}

function fly(g, shot, dt) {
  const { target: p } = shot
  if (p.finish) return false
  if (shot.defense && shot.remaining <= shot.release + 0.075) {
    // A late swerve is unsafe in a narrow gate or in side-by-side traffic.
    const gate = g.layout[p.index]
    const boxed = gate?.walls.length && gate.s - p.s < Math.max(42, p.v * 0.65)
    const crowded = g.field.some(
      (car) => car !== p && !car.finish && Math.abs(car.s - p.s) < 10 && Math.abs(car.x - p.x) < 8
    )
    if (shot.defense === 'shield' || boxed || crowded || p.impact) p.shield = 0.62
    else {
      p.evadeUntil = g.time + 0.6
      p.evadeX = shot.aim
      p.rethink = Math.min(p.rethink, g.time + 0.035)
    }
    p.defendAt = 5.4
    shot.defense = null
  }
  if (shot.remaining > shot.release) shot.aim = p.x
  const step = Math.min(dt, shot.remaining)
  const prevX = shot.x,
    prevS = shot.s
  shot.s += ((p.s - shot.s) * step) / shot.remaining
  shot.x += (shot.aim - shot.x) * Math.min(1, (step * 2) / shot.remaining)
  shot.v = (shot.s - prevS) / step
  shot.vx = (shot.x - prevX) / step
  shot.remaining = remaining(shot.remaining, dt)
  if (p === g.player) g.combat.incoming = shot.remaining || null
  if (!shot.remaining) impact(g, shot)
  return shot.remaining > 0
}

export function tickCombat(g, dt, cmd = {}) {
  const c = g.combat
  if (!c || dt <= 0 || g.player.finish || g.knockedOut) return
  for (const pilot of g.field) {
    pilot.shield = remaining(pilot.shield, dt)
    pilot.defendAt = remaining(pilot.defendAt, dt)
  }
  for (let i = c.explosions.length - 1; i >= 0; i--) {
    const e = c.explosions[i]
    e.age += dt
    if (e.age >= e.duration) c.explosions.splice(i, 1)
  }
  c.cooldown = remaining(c.cooldown, dt)
  if (g.pads > c.pads) {
    const old = c.ammo
    c.ammo = Math.min(maxAmmo, c.ammo + g.pads - c.pads)
    c.pads = g.pads
    if (c.ammo > old) g.emit('ammo')
  }
  if (!g.player.shield) {
    c.charge = Math.min(1, c.charge + dt / recharge)
    if (cmd.shield && c.charge > 1 - 1e-9) {
      c.charge = 0
      g.player.shield = shieldDuration
      g.emit('shield')
    }
  }
  c.shield = g.player.shield
  for (let i = c.shots.length - 1; i >= 0; i--) {
    if (!fly(g, c.shots[i], dt)) c.shots.splice(i, 1)
  }
  rivalFire(g)
  c.target = acquire(g, g.player)
  if (cmd.fire && c.ammo && !c.cooldown && c.target && !g.player.impact) {
    launch(g, g.player, c.target)
    c.target = acquire(g, g.player)
  }
}
