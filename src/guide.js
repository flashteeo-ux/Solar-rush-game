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
