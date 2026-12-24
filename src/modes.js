import { extraModes, extraStart, extraStep, extraHud, extraResult } from './extra.js'
// Special rules are opt-in. Time trials, daily, cup and verified online runs
// always use the base physics and the usual set of rivals.
export function prepareMode(g) {
  if (
    g.solo ||
    g.online ||
    g.cup ||
    ![...Object.keys(extraModes), 'team', 'elimination', 'boss'].includes(g.rule)
  )
    g.rule = 'classic'
  g.drifts = 0
  g.slideTime = 0
  g.slipCharge = 0
  g.driftCooldown = 0
  g.knockedOut = false
  g.modeWon = false
  g.cuts = 0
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
  const points = [0, 0]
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

  if (g.player.finish) g.modeWon = g.rule === 'team' ? teamScore(g)[0] > 52 : g.position === 1
  if (Object.hasOwn(extraModes, g.rule)) extraStep(g, dt)
}

function gap(g) {
  const opponent = g.enemies[0]
  if (opponent.finish) return 'Apex im Ziel'
  const ahead = Math.round(g.player.s - opponent.s)
  return 'Apex · ' + (ahead > 0 ? '+' : '') + ahead + ' m'
}
export function modeStatus(g) {
  if (Object.hasOwn(extraModes, g.rule)) return extraHud(g)
  switch (g.rule) {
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
