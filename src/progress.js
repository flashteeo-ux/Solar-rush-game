import { models } from './airframes.js'
const natural = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0)
const today = () => new Date().toISOString().slice(0, 10)
export function logbook(raw, date = today()) {
  const month = date.slice(0, 7)
  return {
    runs: natural(raw?.runs),
    wins: natural(raw?.wins),
    distance: natural(raw?.distance),
    speed: natural(raw?.speed),
    clean: natural(raw?.clean),
    hits: natural(raw?.hits),
    month,
    season: month === raw?.month ? natural(raw.season) : 0,
    daily: raw?.daily === date ? date : '',
    xp: models.map((_, i) => Math.min(9900, natural(raw?.xp?.[i])))
  }
}
export const level = (x) => Math.min(100, 1 + Math.floor(x / 100))
export function lock(book, id) {
  if (id === 15 && Math.max(...book.xp) < 400) return 'Fahrzeuglevel 5'
  if (id === 16 && book.wins < 10) return '10 Rennsiege'
  return ''
}
export function daily(p, date = today()) {
  const b = (p.logbook = logbook(p.logbook, date))
  if (b.daily) return false
  b.daily = date
  p.sponsor.credits = Math.min(9999999, p.sponsor.credits + 125)
  return true
}
const series = [
  ['Sonnenjagd', 'Turbofelder', 40],
  ['Orbit', 'Kilometer', 50],
  ['Nullkontakt', 'fehlerfreie Zieleinläufe', 3]
]
function event(b) {
  return series[(Number(b.month.slice(5)) - 1) % 3]
}
export function logFinish(p, g, date = today()) {
  if (g.practice || g.logged || !g.player.finish || g.spectator || g.custom || g.free || g.caught)
    return ''
  g.logged = true
  const b = (p.logbook = logbook(p.logbook, date))
  const id = p.workshop.enabled ? p.workshop.airframe : 0
  const win = g.online?.squad
    ? false
    : g.rule === 'squad' || g.rule === 'team'
      ? g.modeWon
      : (!g.solo || g.online?.players.length > 1) && g.position === 1
  const distance = Math.floor(Math.min(g.track.length, g.player.s))
  b.runs++
  b.wins += +!!win
  b.distance += distance
  b.clean += +!g.hits
  b.hits += g.hits
  b.speed = Math.max(b.speed, Math.round(g.maxSpeed || g.player.v * 3.6))
  const bonus = 50 + Math.min(30, g.pads * 3) + (win ? 35 : 0) + (!g.hits ? 15 : 0)
  const before = b.xp[id]
  b.xp[id] = Math.min(9900, before + bonus)
  const [name, , goal] = event(b),
    old = b.season
  b.season += [g.pads, distance, +!g.hits][(Number(b.month.slice(5)) - 1) % 3]
  const cleared =
    old < goal * (name === 'Orbit' ? 1000 : 1) && b.season >= goal * (name === 'Orbit' ? 1000 : 1)
  if (cleared) p.sponsor.credits = Math.min(9999999, p.sponsor.credits + 750)
  return (
    models[id] +
    ' · Level ' +
    level(b.xp[id]) +
    ' · +' +
    (b.xp[id] - before) +
    ' XP' +
    (cleared ? ' · ' + name + ' +750 Cr' : '')
  )
}
export function stats(p) {
  const b = (p.logbook = logbook(p.logbook))
  const [name, unit, goal] = event(b),
    progress = name === 'Orbit' ? Math.floor(b.season / 1000) : b.season
  const active = p.workshop.enabled ? p.workshop.airframe : 0
  return `<div class="pilotLog"><div class="seasonCard"><b>${name} · ${b.month}</b><p>${progress} / ${goal} ${unit} · ${progress >= goal ? '750 Cr verdient' : '750 Cr'}</p><progress value="${progress}" max="${goal}"></progress></div>
 <div class="logNumbers">${[
   [b.runs, 'Zieleinläufe'],
   [b.wins, 'Siege'],
   [(b.distance / 1000).toFixed(1), 'km'],
   [b.speed, 'km/h Spitze'],
   [b.clean, 'Fehlerfrei'],
   [b.hits, 'Treffer kassiert']
 ]
   .map(([n, k]) => `<span><b>${n}</b>${k}</span>`)
   .join('')}</div>
 <button class="strip primary" data-do="claim" ${b.daily ? 'disabled' : ''}>${b.daily ? 'Tagesbonus abgeholt' : '125 Cr Tagesbonus abholen'}</button>
 ${[active, ...models.map((_, i) => i).filter((i) => i !== active)].map((i) => `<p><strong>${models[i]}</strong> · ${lock(b, i) || 'Level ' + level(b.xp[i]) + ' / 100'}${i === active ? ' · Aktiv' : ''}</p>`).join('')}</div><button class="strip" data-do="modes">Spielmodi</button>`
}
