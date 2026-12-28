import { minimumCharge, burstDuration } from './drift.js'
import { lanes, clamp } from './race.js'
import { fork, offset, altitude } from './storm.js'

// Derived solely from the local course and pilot. No steering or network input.
export function readGuide(game) {
  const p = game.player
  if (game.free || game.flux || game.spectator || p.finish) return null
  for (const row of game.layout) {
    const distance = row.s - p.s
    if (distance < 0) continue
    if (distance > clamp(p.v * 1.8, 145, 255)) break
    if (p.arcEnd > row.s && altitude({ s: row.s, arcStart: p.arcStart, arcEnd: p.arcEnd }) > 2.55)
      continue
    const split = game.rule === 'storm' || game.rule === 'extreme'
    const pad = row.pad && !row.used ? row.lane : -1
    const gold = split && pad >= 0 ? fork(row) : -1
    const walls = row.hit ? [] : row.walls
    if (pad < 0 && !walls.length) continue
    const drift = game.rule === 'storm' ? offset(row, game.time) : 0
    const danger =
      !p.phase && distance <= p.v * 0.95 && walls.some((i) => Math.abs(lanes[i] + drift - p.x) < 3.65)
    const cells = lanes.map((_, i) =>
      walls.includes(i) ? 'wall' : i === gold ? 'gold' : i === pad ? 'pad' : 'clear'
    )
    return {
      cells,
      danger,
      distance: Math.ceil(distance),
      position: clamp(50 + (100 * p.x) / (lanes[2] * 3), 0, 100)
    }
  }
  return null
}

export function paintGuide(element, game, enabled) {
  const info = enabled && readGuide(game)
  if (element.hidden !== !info) element.hidden = !info
  if (!info) return
  const [strip, label] = element.children
  for (let i = 0; i < 3; i++) {
    const cell = strip.children[i]
    if (cell.className !== info.cells[i]) cell.className = info.cells[i]
  }
  const distance = info.distance + ' m'
  if (label.textContent !== distance) label.textContent = distance
  strip.style.setProperty('--pilot', Math.round(info.position) + '%')
  element.classList.toggle('hazard', info.danger)
}

// One bit pair per side. Warn early only when a rival is actually catching up.
export function flankWarnings(game) {
  const p = game.player
  if (game.free || game.spectator || p.finish || p.cloak || altitude(p) > 2.55 || game.time < 1) return 0
  let left = 0,
    right = 0
  for (const r of game.enemies) {
    if (r.out || r.cloak || r.finish || altitude(r) > 2.55) continue
    const dx = r.x - p.x,
      gap = p.s - r.s
    if (Math.abs(dx) < 1 || Math.abs(dx) > 8 || gap < -5 || gap > 26) continue
    const warning = gap <= 7 ? 2 : r.v > p.v && gap - 7 <= (r.v - p.v) * 0.65 ? 1 : 0
    if (dx < 0) left = Math.max(left, warning)
    else right = Math.max(right, warning)
  }
  return left | (right << 2)
}

export function paintFlanks(element, game, enabled) {
  const flags = enabled ? flankWarnings(game) : 0
  if (element.dataset.flags === String(flags)) return
  element.dataset.flags = flags
  for (let i = 0; i < 2; i++)
    element.children[i].className = ['', 'closing', 'alongside'][(flags >> (2 * i)) & 3]
}

export function slideStatus(p) {
  if (p.driftTime > 0) {
    const seconds = Math.ceil(p.driftTime * 10) / 10
    return {
      stage: 'burst',
      label: 'Boost ' + seconds.toFixed(1).replace('.', ',') + ' s',
      fill: Math.min(1, p.driftTime / burstDuration(p.driftPower || 1))
    }
  }
  if (!p.drifting) return null
  const charge = p.driftCharge || 0
  const level = Math.floor(charge * 100 + 1e-7)
  return {
    stage: level === 100 ? 'full' : charge + 1e-9 >= minimumCharge ? 'ready' : 'charging',
    label: level === 100 ? 'Max · Loslassen' : 'Drift ' + level + ' %',
    fill: charge
  }
}

export function paintSlide(meter, button, p) {
  const box = meter.parentElement
  const state = slideStatus(p)
  const previous = meter.dataset.stage
  if (!state && previous === 'idle') return
  const stage = state?.stage || 'idle'
  const burst = stage === 'burst'
  if (stage !== previous) {
    meter.dataset.stage = stage
    meter.hidden = !state
    box.classList.toggle('bursting', burst)
    button.classList.toggle('charged', stage === 'full')
  }
  box.classList.toggle('drifting', !!p.drifting)
  const charge = Math.floor((p.driftCharge || 0) * 100 + 1e-7)
  const text = 'Drift ' + charge + ' %'
  if (box.dataset.drift !== text) {
    box.dataset.drift = text
    button.style.setProperty('--level', charge + '%')
  }
  if (!state) return
  const [label, bar] = meter.children
  if (label.textContent !== state.label) label.textContent = state.label
  bar.style.transform = 'scaleX(' + state.fill + ')'
  if (stage === 'full' && previous !== 'full') return 'slideFull'
  if (stage === 'ready' && previous !== 'ready' && previous !== 'full') return 'slideReady'
}
