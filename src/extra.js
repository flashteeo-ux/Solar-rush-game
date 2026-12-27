export const extraModes = {
  storm: [
    'boost',
    'Sturmserie · 10.4',
    'Durchbrich drei Sperren mit Turbo. Einzelne Sperren bewegen sich.'
  ],
  rush: [
    'boost',
    'Boss Rush',
    'Drei Duelle im selben Rennen. Liege an zwei der drei Marken vor dem genannten Boss.'
  ],
  cargo: [
    'car',
    'Frachttransport',
    'Liefere rechtzeitig mit mindestens 50 % Fracht. Treffer kosten 25 %, Turbofelder reparieren 8 %.'
  ],
  stunt: [
    'star',
    'Stunt Arena',
    'Verkette Drifts, Turbofelder und Stunts ab 342 km/h in 4 s. Treffer brechen die Serie.'
  ]
}

export function extraStart(g) {
  g.extra = null
  if (g.rule === 'storm') g.extra = { breaks: 0 }
  if (g.rule === 'rush') {
    g.enemies = [g.enemies[5], g.enemies[10], g.enemies[12]]
    g.enemies.forEach((r, i) =>
      Object.assign(r, {
        x: [-6.5, 6.5, 0][i],
        s: [6, 6, 16][i],
        skill: 0.8 + i / 10,
        boss: true,
        kit: i
      })
    )
    g.extra = { stage: 0, wins: 0 }
  }
  if (g.rule === 'cargo') {
    g.enemies = g.enemies.slice(0, 4)
    g.extra = { integrity: 100, deadline: Math.ceil(g.track.length / 84) + 1, hits: 0, pads: 0 }
  }
  if (g.rule === 'stunt') {
    g.enemies = []
    const pads = g.layout.filter((e) => e.pad).length
    g.extra = {
      score: 0,
      goal: 150 * (pads + g.track.stunts.length),
      chain: 0,
      timer: 0,
      next: 0,
      hits: 0,
      pads: 0,
      drifts: 0
    }
  }
}

function award(e, points) {
  e.chain = Math.min(5, e.chain + 1)
  e.score += points * e.chain
  e.timer = 4
}

export function extraStep(g, dt) {
  const e = g.extra
  if (!e) return
  const p = g.player
  if (g.rule === 'storm') {
    const front = g.time % 16 >= 9
    if (front && !e.front) g.emit('front')
    e.front = front
    g.modeWon = e.breaks >= 3
    return
  }
  if (g.rule === 'rush') {
    const rival = g.enemies[e.stage]
    if (rival && p.s >= ((e.stage + 1) * g.track.length) / 3) {
      if (p.finish ? !rival.finish || p.finish < rival.finish : p.s > rival.s) e.wins++
      e.stage++
    }
    if (p.finish) g.modeWon = e.wins >= 2
    return
  }
  const damage = g.hits - e.hits,
    pads = g.pads - e.pads
  e.hits = g.hits
  e.pads = g.pads
  if (g.rule === 'cargo') {
    e.integrity = Math.min(100, Math.max(0, e.integrity - 25 * damage + 8 * pads))
    if (p.finish) g.modeWon = e.integrity >= 50 && p.finish <= e.deadline
    return
  }
  e.timer = Math.max(0, e.timer - dt)
  if (damage || !e.timer) e.chain = 0
  if (pads) award(e, 100)
  if (g.drifts > e.drifts) award(e, 150)
  e.drifts = g.drifts
  const stunt = g.track.stunts[e.next]
  if (stunt && p.s >= stunt.s + stunt.length) {
    e.next++
    if (p.v >= 95 && !p.immune) award(e, 250)
  }
  if (p.finish) g.modeWon = e.score >= e.goal
}

export function extraHud(g) {
  const e = g.extra
  if (!e) return ''
  if (g.rule === 'storm')
    return (e.front ? '☀ Goldturbo' : e.rival?.name || 'Sturm') + ' · ' + e.breaks + '/3'
  if (g.rule === 'rush') {
    const r = g.enemies[e.stage]
    const distance = Math.ceil(((e.stage + 1) * g.track.length) / 3 - g.player.s)
    return Math.min(2, e.wins) + '/2 · ' + (r ? r.name + ' · ' + distance + ' m' : 'Ziel')
  }
  if (g.rule === 'cargo')
    return e.integrity + ' % · ' + Math.max(0, e.deadline - g.time).toFixed(1) + ' s'
  return e.score + '/' + e.goal + ' · ×' + e.chain
}

export function extraResult(g) {
  if (g.rule === 'storm')
    return (g.modeWon ? 'Route offen' : 'Ziel erreicht') + ' · ' + g.extra.breaks + ' Sperren'
  const e = g.extra
  if (!e) return ''
  if (g.rule === 'rush')
    return (g.modeWon ? 'Boss Rush gewonnen' : 'Boss Rush verloren') + ' · ' + e.wins + '/3'
  if (g.rule === 'cargo')
    return (
      (g.modeWon ? 'Geliefert' : e.integrity < 50 ? 'Fracht beschädigt' : 'Zu spät') +
      ' · ' +
      e.integrity +
      ' %'
    )
  return (g.modeWon ? 'Stuntziel erreicht' : 'Stuntziel verfehlt') + ' · ' + e.score + '/' + e.goal
}
