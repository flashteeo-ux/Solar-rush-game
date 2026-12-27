import { extraModes, extraStart, extraStep, extraHud, extraResult } from './extra.js'
// Special rules are opt-in. Time trials, daily, cup and verified online runs
// always use the base physics and the usual set of rivals.
export function prepareMode(g) {
  if (
    g.solo ||
    g.online ||
    g.cup ||
    ![...Object.keys(extraModes), 'team', 'elimination', 'boss', 'squad', 'royale', 'extreme'].includes(
      g.rule
    )
  )
    g.rule = 'classic'
  g.drifts = 0
  g.slideTime = 0
  g.slipCharge = 0
  g.driftCooldown = 0
  g.knockedOut = false
  g.modeWon = false
  g.cuts = 0
  g.hazards = []
  if (g.rule === 'extreme') {
    const length = g.track.length
    let i = 0
    for (let s = 310; s < length - 120; s += 390) {
      if (g.track.stunts.some((a) => s > a.s - 60 && s < a.s + a.length + 40)) continue
      const gate = g.layout.find((row) => Math.abs(row.s - s) < 85)
      // Never close the only escape lane near a barrier.
      const side = gate?.lane === 2 ? -1 : gate?.lane === 0 ? 1 : i % 2 ? -1 : 1
      g.hazards.push({ s, x: 6 * side, kind: i++ % 3 })
    }
  }
  if (g.rule === 'squad') {
    g.armed = true
    g.frags = [0, 0]
    g.enemies = g.enemies.slice(0, 7)
    g.player.team = 0
    g.enemies.forEach((r, i) => (r.team = 1 - (i % 2)))
  }
  if (g.rule === 'boss') {
    const ace = g.enemies.at(-1)
    Object.assign(ace, { x: -6.5, s: 6, lane: 0, skill: 1, kit: 2, boss: true })
    g.enemies = [ace]
  }
  if (g.rule === 'team') {
    // Split each full row, both launch lanes and the four driving styles.
    g.player.team = 0
    g.enemies.forEach((r, i) => (r.team = [1, 3, 4, 6, 9, 10].includes(i) ? 0 : 1))
  }
  if (Object.hasOwn(extraModes, g.rule)) extraStart(g)
}

function order(a, b) {
  if (a.finish || b.finish) return (a.finish || Infinity) - (b.finish || Infinity)
  return b.s - a.s
}
export function teamScore(g) {
  const points = g.rule === 'squad' ? g.frags.map((n) => 2 * n) : [0, 0]
  const grid = [...g.field].sort(order)
  grid.forEach((pilot, i) => (points[pilot.team] += grid.length - i))
  return points
}

function cutAt(g) {
  return (g.cuts + 1) * g.track.length * 0.14
}
function leaderDistance(g) {
  let lead = g.player.s
  for (const r of g.enemies) if (r.s > lead) lead = r.s
  return lead
}

function elimination(g) {
  if (g.cuts >= 6 || leaderDistance(g) < cutAt(g)) return
  g.cuts++
  const ranked = [...g.field].sort(order)
  const out = ranked.slice(-2)
  if (out.includes(g.player)) {
    g.knockedOut = true
    g.position = ranked.indexOf(g.player) + 1
    g.emit('knockout', g.position)
    return
  }
  g.enemies = g.enemies.filter((r) => !out.includes(r))
  g.field = [g.player, ...g.enemies]
  g.emit('cut', g.field.length)
}

// Charge for a continuous high-speed slide on a bend. Releasing the turn
// cleanly pays once. Grazing the rail or taking damage cancels the attempt.
function drift(g, dt, steer, brake, slope) {
  const p = g.player
  g.driftCooldown = Math.max(0, g.driftCooldown - dt)
  if (p.immune || brake || p.v < 75 || Math.abs(p.x) > 8.4 || g.driftCooldown) {
    g.slideTime = 0
    return
  }
  if (Math.abs(slope) > 0.004 && steer * p.vx > 5 && Math.abs(p.vx) > 7) {
    g.slideTime += dt
    return
  }
  if (g.slideTime >= 0.18) {
    const charge = Math.min(100 - g.energy, 12)
    g.drifts++
    g.energy += charge
    g.driftCooldown = 0.85
    g.emit('drift', Math.round(charge))
  }
  g.slideTime = 0
}

export function advanceMode(g, dt, steer, brake, slope) {
  if (
    g.rule === 'royale' &&
    g.enemies.length &&
    leaderDistance(g) >= (g.track.length * (g.cuts + 1)) / 14
  ) {
    const last = [...g.field].sort(order).pop()
    g.cuts++
    if (last === g.player) {
      g.knockedOut = true
      g.position = g.field.length
      g.emit('knockout', g.position)
      return
    }
    g.enemies = g.enemies.filter((r) => r !== last)
    g.field = [g.player, ...g.enemies]
    g.position = 1 + g.enemies.filter((r) => r.s > g.player.s).length
    if (!g.enemies.length) g.player.finish = g.time
    else g.emit('cut', g.field.length)
  }
  if (g.rule === 'extreme') {
    for (const p of g.field) {
      const i = p.hazardIndex || 0,
        h = g.hazards[i]
      if (!h || p.s < h.s - 3) continue
      p.hazardIndex = i + 1
      if (
        p.s > h.s + 6 ||
        Math.abs(p.x - h.x) > 3.5 ||
        p.immune ||
        p.phase ||
        (p.s > p.arcStart && p.s < p.arcEnd)
      )
        continue
      p.v *= h.kind === 1 ? 0.8 : 0.54
      p.vx = -Math.sign(h.x) * (h.kind === 1 ? 28 : 9)
      p.immune = 0.7
      p.impact = 0.38
      if (p === g.player) {
        g.hits++
        g.emit('hit', disasters[h.kind])
      }
    }
  }
  if (g.rule === 'elimination') elimination(g)
  if (g.knockedOut) return
  drift(g, dt, steer, brake, slope)
  if (g.rule === 'storm' || g.rule === 'rush' || g.rule === 'boss') {
    // Build a slingshot behind a rival, then break sideways to pass.
    if (brake || g.player.impact) g.slipCharge = 0
    else if (g.draft > 0.8) g.slipCharge = Math.min(0.55, g.slipCharge + dt)
    else if (g.draft < 0.55) {
      if (g.slipCharge >= 0.55 && Math.abs(g.player.vx) > 4) {
        g.player.padTimer = Math.max(g.player.padTimer, 0.75)
        g.emit('pass')
      }
      g.slipCharge = 0
    }
  }

  if (g.player.finish)
    g.modeWon =
      g.rule === 'squad'
        ? teamScore(g)[0] > teamScore(g)[1]
        : g.rule === 'team'
          ? teamScore(g)[0] > 52
          : g.position === 1
  if (Object.hasOwn(extraModes, g.rule)) extraStep(g, dt)
}

function gap(g) {
  const opponent = g.enemies[0]
  if (opponent.finish) return 'Apex im Ziel'
  const ahead = Math.round(g.player.s - opponent.s)
  return 'Apex · ' + (ahead > 0 ? '+' : '') + ahead + ' m'
}
const disasters = ['Lava', 'Tornado', 'Einsturz']
export function modeStatus(g) {
  if (Object.hasOwn(extraModes, g.rule)) return extraHud(g)
  switch (g.rule) {
    case 'royale':
      return (
        g.field.length +
        ' übrig · ' +
        Math.max(0, Math.ceil((g.track.length * (g.cuts + 1)) / 14 - leaderDistance(g))) +
        ' m'
      )
    case 'extreme': {
      const h = g.hazards[g.player.hazardIndex || 0]
      return h
        ? disasters[h.kind] +
            (h.x < 0 ? ' links' : ' rechts') +
            ' · ' +
            Math.ceil(h.s - g.player.s) +
            ' m'
        : 'Freie Bahn'
    }
    case 'squad':
    case 'team': {
      const [gold, cyan] = teamScore(g)
      return 'Gold ' + gold + ' · Cyan ' + cyan
    }
    case 'elimination':
      return g.cuts === 6
        ? 'Finalduell'
        : g.field.length + ' übrig · ' + Math.ceil(cutAt(g) - leaderDistance(g)) + ' m'
    case 'boss':
      return gap(g)
    default:
      return ''
  }
}
export function modeResult(g) {
  if (Object.hasOwn(extraModes, g.rule)) return extraResult(g)
  switch (g.rule) {
    case 'royale':
      return g.modeWon ? 'Letzter Pilot · Sieg' : 'Ausgeschieden'
    case 'extreme':
      return 'Extremrennen · Platz ' + g.position
    case 'squad':
      if (teamScore(g)[0] === teamScore(g)[1]) return 'Remis · ' + modeStatus(g)
    case 'team':
      return (g.modeWon ? 'Teamsieg · ' : 'Niederlage · ') + modeStatus(g)
    case 'elimination':
      return g.knockedOut
        ? 'Ausgeschieden · Platz ' + g.position
        : g.modeWon
          ? 'Eliminator gewonnen'
          : 'Finalduell verloren'
    case 'boss':
      return g.modeWon ? 'Apex besiegt' : 'Apex gewinnt'
    default:
      return ''
  }
}
