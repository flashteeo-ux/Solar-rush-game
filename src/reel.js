// Keep just the final eight seconds. Never advance live physics during playback.
export function capture(g) {
  if (!g.reel || g.time < (g.nextShot ?? 0)) return
  g.nextShot = g.time + 1 / 31
  const copy = (r) => ({
    s: r.s,
    x: r.x,
    v: r.v,
    vx: r.vx,
    roll: r.roll,
    impact: r.impact,
    boost: r.boost,
    cloak: r.cloak,
    phase: r.phase,
    kit: r.kit,
    trail: r.trail,
    out: r.out
  })
  g.reel.push({ hits: g.hits, time: g.time, player: copy(g.player), enemies: g.enemies.map(copy) })
  if (g.reel.length > 241) g.reel.shift()
}
export function playback(g, elapsed) {
  const frames = g.reel,
    t = frames[0].time + elapsed * 0.5
  const i = frames.findIndex((f) => f.time >= t)
  if (i < 0) return null
  const b = frames[i],
    a = frames[Math.max(0, i - 1)]
  const f = i ? (t - a.time) / (b.time - a.time) : 0
  const blend = (p, q) => ({
    ...p,
    s: p.s + (q.s - p.s) * f,
    x: p.x + (q.x - p.x) * f,
    roll: p.roll + (q.roll - p.roll) * f
  })
  const player = blend(a.player, b.player),
    enemies = a.enemies.map((p, i) => blend(p, b.enemies[i]))
  return {
    ...g,
    hits: a.hits,
    time: t,
    clip: true,
    player,
    enemies,
    field: [player, ...enemies],
    cockpit: elapsed >= 6 && elapsed < 10,
    wide: elapsed < 6,
    layout: g.layout.map((e) => (e.s > player.s + 4 ? { ...e, hitLane: null, broken: 0 } : e))
  }
}
