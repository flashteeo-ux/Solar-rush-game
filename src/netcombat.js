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
// Cosmetic feedback only. The server resolves targeting, damage and the result.
// Retain a preview across stale snapshots until its input tick is confirmed.
export function previewCombat(g, n, tick) {
  const c = g.combat
  if (!c || g.player.finish) return
  if (n & 2048 && !c.pendingShield && tick >= (c.recharge || 0)) {
    c.pendingShield = tick
    g.emit('shield')
  }
  if (n & 1024 && !c.pendingShot && c.target && c.ammo && tick >= (c.ready || 0) && !g.player.impact) {
    c.pendingShot = { start: tick, end: tick + 168, target: c.target.id, x: g.player.x }
    c.ammo--
    g.emit('fire')
  }
}
export function reconcile(g, data, me, packet) {
  const c = g.combat
  if (!me.arsenal) return
  const a = me.arsenal
  if (me.tick >= c.preview?.tick) c.preview = null
  // Restore server physics and replay only inputs the server hasn't processed.
  // In particular a late missile can invalidate a predicted finish.
  const oldS = g.player.s + (c.offsetS || 0),
    oldX = g.player.x + (c.offsetX || 0)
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
  // Smooth small corrections only in the camera and ship, never in physics.
  c.offsetS = Math.abs(oldS - g.player.s) < 16 && !g.player.finish ? oldS - g.player.s : 0
  c.offsetX = Math.abs(oldX - g.player.x) < 4 && !g.player.finish ? oldX - g.player.x : 0
  if (a.fired > c.fired && !c.pendingShot) emit('fire')
  if (a.shieldEnd > c.shieldEnd && !c.pendingShield) emit('shield')
  if (c.pendingShot?.start <= me.tick) c.pendingShot = null
  if (c.pendingShield <= me.tick) c.pendingShield = 0
  if (a.ammo > (c.confirmedAmmo ?? 3)) emit('ammo')
  Object.assign(c, {
    confirmedAmmo: a.ammo,
    ammo: Math.max(0, a.ammo - Number(!!c.pendingShot)),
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
  const live = c.preview && t - c.preview.tick < 90 ? c.preview : null
  const pendingShot = c.pendingShot && (!live || c.pendingShot.start > live.tick) ? c.pendingShot : null
  const pendingShield = c.pendingShield && (!live || c.pendingShield > live.tick) ? c.pendingShield : 0
  if (live) c.ammo = Math.max(0, live.ammo - Number(!!pendingShot))
  const byId = c.pilots
  byId.clear()
  for (const r of g.enemies) if (!r.out) byId.set(r.id, r)
  byId.set(room.id, g.player)
  c.cooldown = Math.max(
    0,
    ((pendingShot ? pendingShot.start + 180 : (live?.ready ?? c.ready ?? 0)) - t) / 120
  )
  c.shield = g.player.shield = Math.max(
    0,
    ((pendingShield ? pendingShield + 144 : (live?.shieldEnd ?? c.shieldEnd)) - t) / 120
  )
  c.charge = clamp(
    1 - ((pendingShield ? pendingShield + 744 : (live?.recharge ?? c.recharge ?? 0)) - t) / 600,
    0,
    1
  )
  c.target = null
  let best = Infinity
  for (const r of g.enemies) {
    const gap = r.s - g.player.s
    if (room.squad && r.team === g.player.team) continue
    if (r.cloak || r.out || !r.target || r.finish || gap < -4 || gap > 240) continue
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
    if (!owner || (!r.arsenal && owner !== g.player)) continue
    if (owner !== g.player) owner.shield = Math.max(0, (r.arsenal.shieldEnd - t) / 120)
    const shots = owner === g.player && live ? live.shots : r.arsenal?.shots || []
    const pending = owner === g.player && pendingShot
    for (let i = 0; i < shots.length + (pending ? 1 : 0); i++) {
      const q = shots[i] || pending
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
