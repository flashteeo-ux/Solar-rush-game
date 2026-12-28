// Full races retain the start even on very long runs. Halve the sample
// frequency once the cap is reached, leaving the physics tape untouched.
export function capture(g) {
  if (!g.reel || g.time < (g.nextShot ?? 0)) return
  if (g.reel.at(-1)?.time === g.time) return
  if (g.fullReel && g.reel.length >= 3000) {
    g.reel = g.reel.filter((_, i) => !(i % 2))
    g.sampleGap *= 2
  }
  g.nextShot = g.time + (g.fullReel ? (g.sampleGap ??= 1 / 15) : 1 / 31)
  const copy = ({
    s,
    x,
    v,
    vx,
    roll,
    impact,
    boost,
    drifting,
    driftTime,
    cloak,
    phase,
    kit,
    trail,
    out,
    team,
    shield,
    airframe,
    look,
    name,
    arcStart,
    arcEnd
  }) => ({
    s,
    x,
    v,
    vx,
    roll,
    impact,
    boost,
    drifting,
    driftTime,
    cloak,
    phase,
    kit,
    trail,
    out,
    team,
    shield,
    airframe,
    look,
    name,
    arcStart,
    arcEnd
  })
  const combat = g.combat
    ? {
        shots: g.combat.shots.map(({ s, x, v, vx, remaining, duration, owner, target }) => ({
          s,
          x,
          v,
          vx,
          remaining,
          duration,
          own: owner === g.player,
          incoming: target === g.player
        })),
        explosions: g.combat.explosions.map((e) => ({ ...e }))
      }
    : null
  g.reel.push({
    flux: g.flux ? { next: g.flux.you.next, chain: g.flux.you.chain, burst: g.flux.you.burst } : null,
    energy: g.energy,
    draft: g.draft,
    hits: g.hits,
    time: g.time,
    player: copy(g.player),
    enemies: g.enemies.map(copy),
    combat
  })
  if (!g.fullReel && g.reel.length > 241) g.reel.shift()
}
export function playback(g, elapsed) {
  const frames = g.reel,
    t = frames[0].time + elapsed * (g.fullReel ? 1 : 0.5)
  if (t > frames.at(-1).time) return null
  let lo = 0,
    hi = frames.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (frames[mid].time < t) lo = mid + 1
    else hi = mid
  }
  const b = frames[lo],
    a = b.time === t ? b : frames[Math.max(0, lo - 1)],
    f = a !== b ? (t - a.time) / (b.time - a.time) : 0
  const blend = (p, q) => ({
    ...p,
    v: q.v == null || p.v == null ? p.v : p.v + (q.v - p.v) * f,
    vx: q.vx == null || p.vx == null ? p.vx : p.vx + (q.vx - p.vx) * f,
    s: p.s + (q.s - p.s) * f,
    x: p.x + (q.x - p.x) * f,
    roll: p.roll + (q.roll - p.roll) * f
  })
  const player = blend(a.player, b.player)
  const enemies = a.enemies.map((p, i) =>
    blend(
      p,
      a.enemies.length === b.enemies.length
        ? b.enemies[i]
        : b.enemies.find((q) => q.name === p.name) || p
    )
  )
  const combat = a.combat
    ? {
        ...a.combat,
        shots: a.combat.shots.map((s) => ({
          ...s,
          owner: s.own ? player : null,
          target: s.incoming ? player : null,
          s: s.s + (t - a.time) * s.v,
          x: s.x + (t - a.time) * s.vx
        }))
      }
    : null
  return {
    ...g,
    combat,
    flux: a.flux ? { ...g.flux, you: a.flux } : null,
    energy: a.energy,
    draft: a.draft,
    hits: a.hits,
    time: t,
    clip: true,
    player,
    enemies,
    field: [player, ...enemies],
    cockpit: g.fullReel ? g.cockpit : elapsed >= 6 && elapsed < 10,
    wide: g.fullReel ? g.wide : elapsed < 6,
    layout: g.layout.map((e) =>
      e.s > player.s + 4 ? { ...e, hitLane: null, broken: 0, used: false } : e
    )
  }
}

// Timeline positions are milliseconds in the recording. Re-anchor on each
// speed, seek or pause change so the view never jumps to a different frame.
export class ReviewClock {
  constructor(duration, now) {
    this.duration = duration
    this.anchor = now
    this.offset = 0
    this.rate = 1
    this.paused = false
  }

  position(now) {
    return this.offset + (this.paused ? 0 : Math.max(0, now - this.anchor) * this.rate)
  }

  seek(ms, now) {
    this.offset = Math.min(this.duration, Math.max(0, ms))
    this.anchor = now
  }

  toggle(now) {
    this.seek(this.position(now), now)
    this.paused = !this.paused
  }

  cycle(now) {
    this.seek(this.position(now), now)
    this.rate = this.rate === 2 ? 0.25 : this.rate * 2
  }
}

const cues = new Map(
  Object.entries({
    hit: 'Kollision',
    breach: 'Durchbruch',
    block: 'Abgewehrt',
    dodge: 'Ausweichmanöver',
    strike: 'Volltreffer',
    missileHit: 'Raketentreffer',
    pass: 'Überholt',
    cut: 'Abkürzung',
    pad: 'Turbofeld',
    finish: 'Ziel',
    knockout: 'Ausgeschieden',
    caught: 'Eingeholt'
  })
)

export function markHighlight(g, name, value) {
  if (!g.reel || !g.highlights) return
  const label =
    name === 'driftBoost'
      ? 'Drift-Boost · ' + value + ' %'
      : name === 'split'
        ? 'Sektor ' + (value + 1)
        : cues.get(name)
  if (!label) return
  const last = g.highlights.at(-1)
  if (last && last.label === label && g.time - last.time < 1) return
  if (g.highlights.length >= 90 && !['split', 'finish', 'caught', 'knockout'].includes(name)) return
  g.highlights.push({ time: g.time, label })
}
