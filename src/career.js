import { icon } from './icons.js'

const dayMs = 86400000
const counted = new WeakSet()
const rare = [1, 2, 3, 5, 8, 12, 18, 25, 35, 50]
const common = [3, 6, 10, 15, 25, 40, 60, 90, 125, 175]
const one = (condition) => (condition ? 1 : 0)
const gates = (type) => (g) => (g.track.stunts ?? []).filter((a) => a.type === type).length

// Cumulative counters determine the earned tier. Crossing more than one
// threshold in a run awards every tier exactly once, including after reload.
const series = [
  [
    'finish',
    'Langstrecke',
    'Zieleinläufe',
    'race',
    () => 1,
    [1, 5, 12, 25, 50, 100, 150, 250, 350, 500]
  ],
  [
    'pads',
    'Turbolader',
    'Turbofelder getroffen',
    'fast',
    (g) => g.pads,
    [10, 30, 75, 150, 300, 500, 800, 1200, 1800, 2500]
  ],
  ['loops', 'Über Kopf', 'Loopings geflogen', 'loop', gates('loop'), common],
  ['jumps', 'Überflieger', 'Sprünge gelandet', 'jump', gates('jump'), common],
  ['clean', 'Präzision', 'Läufe ohne Treffer', 'star', (g) => one(g.hits === 0), rare],
  [
    'speed',
    'Schallgrenze',
    'Läufe mit mindestens 450 km/h Spitze',
    'fast',
    (g) => one(g.maxSpeed >= 450),
    common
  ],
  [
    'reserve',
    'Energiesparmeister',
    'Zieleinläufe mit mindestens 60 % Turbo',
    'car',
    (g) => one(g.energy >= 60),
    rare
  ],
  [
    'podium',
    'Podium',
    'Top 3 im Rennen mit mindestens 4 Piloten',
    'trophy',
    (g) => one(!g.solo && g.field?.length >= 4 && g.position <= 3),
    rare
  ],
  [
    'wins',
    'Siegeswille',
    'Siege gegen die KI',
    'trophy',
    (g) =>
      one(
        !g.solo && (['team', 'rush', 'cargo', 'stunt'].includes(g.rule) ? g.modeWon : g.position === 1)
      ),
    rare
  ],
  ['trial', 'Zeitjäger', 'Zeitfahren ohne Tagessprint', 'time', (g) => one(g.solo && !g.daily), common],
  [
    'gold',
    'Goldrausch',
    'Tagessprints in höchstens 22 s',
    'time',
    (g) => one(g.daily && g.player.finish <= 22),
    rare
  ],
  ['sprint', 'Tagesform', 'Tagessprints abgeschlossen', 'time', (g) => one(g.daily), rare],
  [
    'cup',
    'Tourpilot',
    'Grand-Prix-Etappen beendet',
    'race',
    (g) => one(g.cup),
    [1, 3, 6, 10, 15, 20, 24, 36, 48, 72]
  ],
  ['team', 'Staffel', 'Teamrennen beendet', 'game', (g) => one(g.rule === 'team'), rare],
  ['boss', 'Herausforderer', 'Bossduelle beendet', 'race', (g) => one(g.rule === 'boss'), rare],
  [
    'elim',
    'Überlebenskünstler',
    'Eliminator-Zieleinläufe',
    'race',
    (g) => one(g.rule === 'elimination'),
    rare
  ],
  ...['Solaris', 'Falcon', 'Titan'].map((name, i) => [
    'kit' + i,
    name,
    'Zieleinläufe mit ' + name,
    'car',
    (g) => one(g.chassis === i),
    common
  ]),
  [
    'pro',
    'Profiklasse',
    'Zieleinläufe auf Profi-Strecken',
    'globe',
    (g) => one(g.track.difficulty === 3 && !g.daily),
    rare
  ]
].map(([id, name, label, symbol, measure, goals]) => ({ id, name, label, symbol, measure, goals }))

const byId = Object.fromEntries(series.map((s) => [s.id, s]))
const pools = [
  [
    ['finish', 2],
    ['pads', 15],
    ['loops', 3],
    ['jumps', 3]
  ],
  [
    ['trial', 1],
    ['kit1', 1],
    ['sprint', 1],
    ['kit2', 1],
    ['kit0', 1]
  ],
  [
    ['clean', 1],
    ['reserve', 1],
    ['speed', 2],
    ['pro', 1],
    ['boss', 1],
    ['team', 1]
  ]
]
const integer = (n) => (Number.isSafeInteger(n) && n > 0 ? Math.min(n, 100000000) : 0)
function counters(source) {
  return Object.fromEntries(series.map(({ id }) => [id, integer(source?.[id])]))
}
function period(index, old) {
  return { index, stats: counters(old?.index === index ? old.stats : null) }
}
export function readCareer(saved, now = Date.now()) {
  const day = Math.floor(now / dayMs)
  // UTC epoch was a Thursday. Anchor the weekly reset to Monday.
  return {
    stats: counters(saved?.stats),
    day: period(day, saved?.day),
    week: period(Math.floor((day + 3) / 7), saved?.week)
  }
}
function tasks(c, weekly) {
  const { index, stats } = weekly ? c.week : c.day
  return pools.map((pool, i) => {
    const [id, n] = pool[(((index + i) % pool.length) + pool.length) % pool.length]
    return { id, target: n * (weekly ? 5 : 1), value: stats[id], xp: (weekly ? 5 : 1) * (40 + i * 10) }
  })
}
function level(s, stats) {
  return s.goals.filter((t) => stats[s.id] >= t).length
}
export function trophyCount(c) {
  return c ? series.reduce((sum, s) => sum + level(s, c.stats), 0) : 0
}
export function award(profile, game, now = Date.now()) {
  if (game.online || !(game.player?.finish > 0) || counted.has(game.player)) return 0
  counted.add(game.player)
  const c = (profile.career = readCareer(profile.career, now))
  const current = [...tasks(c, false), ...tasks(c, true)]
  let bonus = 0
  for (const s of series) {
    const before = level(s, c.stats)
    const delta = integer(s.measure(game))
    for (const set of [c.stats, c.day.stats, c.week.stats]) set[s.id] += delta
    const after = level(s, c.stats)
    for (let i = before; i < after; i++) bonus += 25 + 5 * i
  }
  const updated = [...tasks(c, false), ...tasks(c, true)]
  updated.forEach(({ value, target, xp }, i) => {
    if (value >= target && current[i].value < target) bonus += xp
  })
  profile.xp += bonus
  return bonus
}

function meter(n, t) {
  return '<progress max="' + t + '" value="' + Math.min(n, t) + '" aria-label="Fortschritt"></progress>'
}
function card(c, weekly) {
  const list = tasks(c, weekly)
  const count = list.filter((t) => t.value >= t.target).length
  return `<div class="contractCard"><h3>${weekly ? 'Woche' : 'Heute'}<b>${count}/3</b></h3>${list
    .map(
      ({ id, target, value, xp }) => `
 <div class="contractTask ${value >= target ? 'cleared' : ''}">
 <strong>${byId[id].label}</strong>
 <div>${Math.min(target, value)} / ${target}${meter(value, target)}<b>${value >= target ? '✓ ' : ''}+${xp} XP</b></div>
 </div>`
    )
    .join('')}</div>`
}
function shelf(s, stats) {
  const n = level(s, stats)
  const target = s.goals[Math.min(n, 9)]
  return `<details class="medalSeries ${n === 10 ? 'complete' : ''}"><summary>
 ${icon(s.symbol)}
 <span><strong>${s.name}</strong> · ${n}/10<br>${s.label}</span>
 <b>${stats[s.id]} / ${target}</b>
 </summary>
 <ol>${s.goals.map((t, i) => `<li class="${n > i ? 'earned' : ''}">${t} ${n > i ? '✓' : ''}<span>+${25 + i * 5} XP</span></li>`).join('')}</ol></details>`
}
export function contractsScreen(profile, dialog, now = Date.now()) {
  const c = readCareer(profile.career, now)
  const total = trophyCount(c)
  dialog(
    'Aufträge',
    `<div id="contractBook">
 <div class="contractGrid">${card(c, false)}${card(c, true)}</div>
 <p>Der Zieleinlauf zählt. Neue Aufträge täglich und montags um 00:00 UTC. Nur im Einzelspiel. Bonus-XP erhältst du automatisch.</p>
 <h3>${icon('trophy')} Trophäen <b>${total} / 200</b></h3>
 ${meter(total, 200)}
 <p>Wähle eine Serie, um alle zehn Stufen und Belohnungen zu sehen.</p>
 ${series.map((s) => shelf(s, c.stats)).join('')}
 <button class="strip primary" data-do="back">Zurück</button></div>`,
    true,
    'Karriere · Einzelspiel'
  )
}
