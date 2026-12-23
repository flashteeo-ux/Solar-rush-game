import { rivalNames } from './ai.js'
export const stages = [4, 6, 12, 18, 24, 36, 42, 54, 60, 78, 84, 96]
export const classes = ['Orbit', 'Nova', 'Zenit']
export const tiers = [0, 4, 10]
export const opponent = (i) => rivalNames[i === 11 ? 12 : i]
export const stars = (mask) => Number(!!(mask & 1)) + Number(!!(mask & 2)) + Number(!!(mask & 4))
export const total = (league) => league.reduce((sum, r) => sum + stars(r.mask), 0)
export const available = (league, i) =>
  Number.isInteger(i) && i >= 0 && i < stages.length && total(league) >= tiers[Math.floor(i / 4)]
export const target = (i) => 6 + Math.floor(i / 4)
export function readFlux(data) {
  return stages.map((_, i) => {
    const row = data?.[i],
      ms = row?.ms
    if (!Number.isInteger(ms) || ms < 5000 || ms >= 3600000) return { ms: 0, mask: 0, rings: 0 }
    return {
      ms,
      mask: Number.isInteger(row.mask) ? (row.mask & 7) | 1 : 1,
      rings: Number.isInteger(row.rings) && row.rings >= 0 && row.rings <= 10 ? row.rings : 0
    }
  })
}
// Place ten rings on legal racing lines, including a mid-air gate on jumps.
export function fluxGates(game) {
  const rows = game.layout.map(({ s, lane }) => ({ s, lane }))
  for (const stunt of game.track.stunts)
    if (stunt.type === 'jump') rows.push({ s: stunt.s + stunt.length / 2, lane: 1, air: true })
  rows.sort((a, b) => a.s - b.s)
  const gates = rows.filter((r) => r.air)
  for (let i = 0; i < 10 && gates.length < 10; i++) {
    const aim = ((i + 0.45) * game.track.length) / 10
    if (gates.some((g) => g.air && Math.floor((10 * g.s) / game.track.length) === i)) continue
    const possible = rows.filter(
      (r) => !gates.includes(r) && gates.every((g) => Math.abs(g.s - r.s) >= 130)
    )
    if (!possible.length) continue
    gates.push(possible.reduce((a, b) => (Math.abs(a.s - aim) <= Math.abs(b.s - aim) ? a : b)))
  }
  return gates.sort((a, b) => a.s - b.s)
}
const counter = () => ({ next: 0, hits: 0, chain: 0, peak: 0, bursts: 0, burst: 0, history: [] })
export function resetFlux(g) {
  const i = g.fluxStage
  const rival = g.enemies.find((r) => r.name === opponent(i))
  Object.assign(rival, { s: 0, x: -6.75, lane: 0, skill: 0.14 + i * 0.075, boss: i === 11, kit: i % 3 })
  g.enemies = [rival]
  g.flux = { line: fluxLine, gates: fluxGates(g), you: counter(), rival: counter() }
}
// Rivals commit to a ring only when no intervening barrier needs priority.
export function fluxLine(g, r, next) {
  const state = g.flux.rival,
    gate = g.flux.gates[state.next]
  if (!gate || gate.s - r.s > Math.max(80, r.v * 1.08) || (next && next.s < gate.s - 10)) return null
  const focus = (state.next * 7 + g.fluxStage * 3) % 10
  if (focus >= (g.skill === 'elite' ? 10 : g.skill === 'rookie' ? 4 : 6 + Math.floor(g.fluxStage / 4)))
    return null
  return (gate.lane - 1) * 6.75
}
export function tickFlux(g, dt) {
  const { gates, you, rival } = g.flux
  function advance(p, c) {
    c.burst = Math.max(0, c.burst - dt)
    const gate = gates[c.next]
    if (!gate || p.s < gate.s) return
    const hit = Math.abs(p.x - (gate.lane - 1) * 6.75) <= 3.15
    c.next++
    c.history.push(hit)
    c.chain = hit ? c.chain + 1 : 0
    c.peak = Math.max(c.chain, c.peak)
    if (hit) {
      c.hits++
      const boost = c.chain % 3 === 0
      const battery = c === you ? g : p
      battery.energy = Math.min(100, battery.energy + 12)
      if (boost) {
        c.bursts++
        c.burst = 1.65
        p.padTimer = Math.max(p.padTimer, c.burst)
      }
      if (c === you) g.emit(boost ? 'fluxBurst' : c.chain % 3 === 1 ? 'fluxOne' : 'fluxTwo', c.chain)
    } else if (c === you) g.emit('fluxMiss')
  }
  advance(g.player, you)
  advance(g.enemies[0], rival)
}
export function finishFlux(profile, g) {
  const i = g.fluxStage,
    row = profile.flux[i]
  const ms = Math.round(g.player.finish * 1000),
    hits = g.flux.you.hits
  const earned = 1 | (g.position === 1 ? 2 : 0) | (hits >= target(i) ? 4 : 0)
  const added = stars(earned & ~row.mask)
  const before = row.ms
  row.mask |= earned
  row.rings = Math.max(row.rings, hits)
  row.ms = before ? Math.min(ms, before) : ms
  const cr = Math.min(9999999 - profile.sponsor.credits, added * 75)
  profile.sponsor.credits += cr
  return { before, earned, added, cr }
}
