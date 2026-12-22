import { restoreMarks } from './netstate.js'
import { STEP, clamp } from './race.js'
import { decode, callsign } from './protocol.js'

export function initNetCombat(g) {
  g.combat = {
    ammo: 3,
    cooldown: 0,
    shield: 0,
    charge: 1,
    shots: [],
    explosions: [],
    incoming: null,
    seen: new Set(),
    pilots: new Map(),
    trailPool: [],
    fired: 0,
    shieldEnd: 0
  }
}
export function reconcile(g, data, me, packet) {
  const c = g.combat
  if (!me.arsenal) return
  const a = me.arsenal
  // Restore server physics and replay only inputs the server hasn't processed.
  // In particular a late missile can invalidate a predicted finish.
  const { player, marks, ...state } = data.snapshot
  if (marks) restoreMarks(g.layout, marks)
  Object.assign(g.player, player)
  Object.assign(g, state)
  const emit = g.emit
  g.emit = () => {}
  try {
    for (let i = me.tick; i < packet.length && !g.player.finish; i++) g.step(STEP, decode(packet[i]))
  } finally {
    g.emit = emit
  }
  if (a.fired > c.fired) emit('fire')
  if (a.shieldEnd > c.shieldEnd) emit('shield')
  if (a.ammo > c.ammo) emit('ammo')
  Object.assign(c, {
    ammo: a.ammo,
    ready: a.ready,
    fired: a.fired,
    shieldEnd: a.shieldEnd,
    recharge: a.recharge
  })
  for (const r of data.players) {
    for (const e of r.arsenal?.events || []) {
      if (c.seen.has(e.key)) continue
      c.seen.add(e.key)
      c.explosions.push({ ...e, age: 0, duration: 0.64, blocked: e.kind !== 'missileHit' })
      if (r.id === data.id) emit(e.kind)
      else if (e.owner === data.id && e.kind === 'missileHit') emit('strike', callsign(r.id))
    }
  }
}

export function onlineEffects(g, dt) {
  const c = g.combat,
    t = g.time * 120,
    room = g.online
  const byId = c.pilots
  byId.clear()
  for (const r of g.enemies) if (!r.out) byId.set(r.id, r)
  byId.set(room.id, g.player)
  c.cooldown = Math.max(0, ((c.ready || 0) - t) / 120)
  c.shield = g.player.shield = Math.max(0, (c.shieldEnd - t) / 120)
  c.charge = clamp(1 - ((c.recharge || 0) - t) / 600, 0, 1)
  c.target = null
  let best = Infinity
  for (const r of g.enemies) {
    const gap = r.s - g.player.s
    if (r.out || !r.target || r.finish || gap < -4 || gap > 240) continue
    const cost = Math.abs(gap) + Math.abs(r.x - g.player.x) * 2
    if (cost < best) {
      c.target = r
      best = cost
    }
  }
  c.shots.length = 0
  let incoming = null
  for (const r of room.players) {
    const owner = byId.get(r.id)
    if (!owner || !r.arsenal) continue
    if (owner !== g.player) owner.shield = Math.max(0, (r.arsenal.shieldEnd - t) / 120)
    for (const q of r.arsenal.shots) {
      const target = byId.get(q.target)
      if (!target || target.finish || t >= q.end || t < q.start) continue
      const u = (t - q.start) / (q.end - q.start),
        remaining = (q.end - t) / 120
      if (target === g.player && (incoming == null || remaining < incoming)) incoming = remaining
      const aim = room.players.find((o) => o.id === q.target)?.arsenal?.aim[q.key] ?? target.x
      // Close launches arc ahead so overlapped ghost ships still see the rocket.
      const arc = Math.max(0, 12 - Math.abs(target.s - owner.s)) * Math.sin(u * Math.PI)
      const s = owner.s + (target.s - owner.s) * u + arc
      const shot = (c.trailPool[c.shots.length] ??= {})
      Object.assign(shot, {
        owner,
        target,
        s,
        x: q.x + (aim - q.x) * u,
        v: 125,
        vx: ((aim - q.x) * 120) / (q.end - q.start),
        duration: (q.end - q.start) / 120,
        remaining
      })
      c.shots.push(shot)
    }
  }
  if (incoming != null && (c.incoming == null || incoming > c.incoming + 0.05)) g.emit('lock')
  c.incoming = incoming
  for (let i = c.explosions.length - 1; i >= 0; i--) {
    const e = c.explosions[i]
    if ((e.age += dt) >= e.duration) c.explosions.splice(i, 1)
  }
}
