// The seasonal series uses UTC months and a best result per course.
export const ranks = ['Bronze', 'Silber', 'Gold', 'Platin', 'Diamant', 'Legende']
export const limits = [0, 20, 50, 90, 140, 200]
export const month = () => new Date().toISOString().slice(0, 7)
export function season(raw, n = 100) {
  const key = month()
  const scores = Array.from({ length: n }, (_, i) => {
    const v = raw?.month === key ? raw.scores?.[i] : 0
    return Number.isInteger(v) && v > 0 && v <= 30 ? v : 0
  })
  return { month: key, scores }
}
export function standing(s) {
  const points = s.scores.reduce((a, b) => a + b, 0)
  const level = limits.filter((v) => v <= points).length - 1
  return { points, level, name: ranks[level], next: limits[level + 1] }
}
export function prize(profile, g) {
  const s = (profile.storm = season(profile.storm))
  const before = standing(s)
  const rival = g.extra.rival
  const duel = !!rival && (!rival.finish || rival.finish > g.player.finish)
  const score = Math.min(
    30,
    (duel ? 8 : 5) + Math.min(10, g.extra.breaks * 2) + Math.max(0, 16 - g.position)
  )
  s.scores[g.variant] = Math.max(score, s.scores[g.variant])
  const now = standing(s)
  const credits = Math.min(9999999 - profile.sponsor.credits, 150 * (now.level - before.level))
  profile.sponsor.credits += credits
  return { ...now, duel, delta: now.points - before.points, credits }
}
export function offset(e, t) {
  return e.walls.length === 1 ? 1.45 * Math.sin(t * 2.6 + e.s) : 0
}
export const chapters = [
  'Im Hafen fällt das Stromnetz aus. Rook sichert die erste Route. Folge den blauen Feldern.',
  'Nova meldet eine zweite Front. Die äußeren Spuren führen durch bewegliche Sperren.',
  'Das Team braucht Energie. Durchbrich die Sperren mit Turbo und öffne den Korridor.',
  'Die Relais stehen wieder. Jage das Spitzenfeld durch den Sturm.',
  'Apex verteidigt den letzten Sender. Gewinne auf neuen Kursen Punkte für den Titel.',
  'Der Solarring leuchtet wieder. Verteidige deinen Titel bis zum Monatswechsel.'
]
export function fork(e) {
  if (!e.pad || e.walls.length !== 1) return -1
  return 3 - e.lane - e.walls[0]
}
export const rivals = [0, 9, 5, 7, 11, 12]

// Optional high line over the next encounter, measured in track metres.
// Avoid intersecting authored loops, landing zones or the finish gate.
export function launchArc(g, e) {
  const next = g.layout[g.layout.indexOf(e) + 1]
  if (
    !next ||
    next.s - e.s > 275 ||
    next.s + 64 >= g.track.length ||
    g.track.stunts?.some((a) => a.s < next.s + 65 && a.s + a.length > e.s - 12)
  )
    return
  g.player.arcStart = g.player.s
  g.player.arcEnd = next.s + 56
  g.emit('skyline')
}
export function altitude(p) {
  if (!(p.s > p.arcStart && p.s < p.arcEnd)) return 0
  const u = (p.s - p.arcStart) / (p.arcEnd - p.arcStart)
  return 13 * Math.sin(Math.PI * u) ** 2
}
