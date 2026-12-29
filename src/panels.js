import { duelResult, duelTrace } from './duel.js'
import { sharePanel, duelGraph } from './duel-ui.js'
import { matchingTracks } from './atlas.js'
import { podium } from './masters.js'
import { analysisFor } from './sector.js'
import { sponsorButton } from './sponsor.js'
import { medal } from './daily.js'
import { skills, coach } from './infinity.js'
import { trophyCount } from './career.js'
import { modeResult } from './modes.js'
import { table, cupLength } from './cup.js'
import { icon } from './icons.js'
import { help } from './help.js'
import { formatTime, unlocked, save, getRecord } from './profile.js'
import { challengesFor } from './challenges.js'
import { paints } from './ships.js'
import { tracks, makeCourse, worlds } from './course.js'

const $ = (s) => document.querySelector(s)
const modal = $('#modal')
const contents = $('#modal section')
const action = (name, text, primary = false, i = '') =>
  `<button data-do="${name}" class="strip ${primary ? 'primary' : ''}">${i ? icon(i) : ''}${text}</button>`
const closeButton =
  '<button data-do="back" class="close" aria-label="Zurück">' + icon('close') + '</button>'
let opener
export function dialog(name, body, close = true, eyebrow = 'Solar Rush') {
  if (modal.hidden) opener = document.activeElement
  modal.hidden = false
  for (const e of ['#lobby', '#hud', '#garage', '#top']) $(e).inert = true
  contents.innerHTML =
    (close ? closeButton : '') +
    '<small>' +
    eyebrow +
    '</small><h2 id="modalTitle">' +
    name +
    '</h2>' +
    body
  contents.scrollTop = 0
  const first = contents.querySelector('.primary, .option') || contents.querySelector('button')
  first?.focus({ preventScroll: true })
}
export function closeDialog() {
  modal.hidden = true
  contents.innerHTML = ''
  for (const e of ['#lobby', '#hud', '#garage', '#top']) $(e).inert = false
  if (opener?.isConnected) opener.focus({ preventScroll: true })
  opener = null
}
export function pauseScreen(g) {
  dialog(
    'Pause',
    action('resume', 'Weiter', true, 'play') +
      action('restart', 'Neu starten', false, 'redo') +
      (g.practice
        ? '<button class="option" data-do="showLine" aria-pressed="' +
          g.showLine +
          '"><span>Trainingslinie</span><b>' +
          (g.showLine ? 'An' : 'Aus') +
          '</b></button>'
        : '') +
      action('photo', 'Fotomodus', false, 'expand') +
      action('controls', 'Steuerung', false, 'game') +
      action('settings', 'Einstellungen', false, 'menu') +
      action('home', 'Hauptmenü') +
      (g.practice
        ? '<p>Training · Sektor ' +
          g.practice.sector +
          ' · ' +
          Math.ceil(g.practice.end - g.player.s) +
          ' m bis zum Ziel</p>'
        : g.daily
          ? ''
          : goals(g.variant, 0, 'Streckenziele', false)),
    true,
    g.track.name
  )
}
export function settingsScreen(p, paused) {
  function option(key, title, val) {
    return `<button class="option" data-do="${key}"><span>${title}</span><b>${val}${icon('next')}</b></button>`
  }
  const on = (v) => (v ? 'An' : 'Aus')
  dialog(
    'Einstellungen',
    (paused
      ? ''
      : option('abilities', 'Fähigkeiten', 'Belegen') +
        option('solo', 'Modus', p.solo ? 'Zeitfahren' : 'Rennen') +
        option('skill', 'KI-Stärke', skills[p.skill]) +
        (p.solo
          ? '<p>Fliege allein gegen den Geist deiner persönlichen Bestzeit.</p>'
          : '<p>Tritt gegen 13 lernende Rivalen an. Auf den ersten vier Strecken bringt dir ein Podiumsplatz eine neue Lackierung.</p>')) +
      option('sfx', 'Soundeffekte', on(p.sound && !p.mute)) +
      (globalThis.speechSynthesis ? option('commentator', 'Kommentator', on(p.commentator)) : '') +
      option('music', 'Musik', on(p.music && !p.mute)) +
      option('camera', 'Kamera', p.cockpit ? 'Cockpit' : p.wide ? 'Weit' : 'Nah') +
      option('calm', 'Ruhige Kamera', on(p.calm)) +
      option('quality', 'Grafik', ['Automatisch', 'Hoch', 'Performance', 'Ultra'][p.quality]) +
      option('guidance', 'Spurvorschau', on(p.guidance)) +
      option('telemetry', 'FPS und Ping', on(p.telemetry)) +
      option('credits', 'Lizenzen', 'Ansehen') +
      action('back', 'Fertig', true)
  )
}
export function creditsScreen() {
  dialog(
    'Lizenzen',
    '<div class="credits">' + $('#licenses').innerHTML + '</div>' + action('back', 'Zurück', true)
  )
}
export function helpScreen() {
  dialog('Steuerung', '<div class="help">' + help + '</div>' + action('back', 'Zurück', true))
}
export function finishScreen(g, result) {
  if (g.cup) {
    cupScreen(result.profile, g, result)
    return
  }
  const name = g.daily
    ? medal(g.player.finish)
    : g.solo
      ? 'Ziel erreicht'
      : g.position === 1
        ? 'Sieg!'
        : g.position + '. Platz'
  const title = result.best ? 'Neue Bestzeit' : 'Rennzeit'
  const duel = g.duel && duelResult(g.player.finish, g.duel.time)
  const trace = duelTrace(g)
  const analysis = !duel && analysisFor(g, result.profile)
  const value = g.player.finish
  const diff = result.previous ? value - result.previous : null
  const delta =
    diff === null
      ? ''
      : `<em class="${diff <= 0 ? 'gain' : ''}">${diff > 0 ? '+' : ''}${diff.toFixed(3).replace('.', ',')} s</em>`
  dialog(
    duel?.title || modeResult(g) || name,
    `
    ${duel ? `<div class="duelScore"><span>Du · ${formatTime(value)}</span><span>Geist · ${formatTime(g.duel.time)}</span><b>${duel.margin}</b></div>` : ''}
    ${duel ? duelGraph(trace) : ''}
    ${podium(g)}${result.master ? '<p class="fxAnalysis">' + result.master + '</p>' : ''}
    ${result.storm ? '<p class="fxAnalysis">' + result.storm.name + ' · ' + g.extra.rival.name + (result.storm.duel ? ' geschlagen' : ' vorne') + ' · +' + result.storm.delta + ' Punkte · ' + result.storm.points + ' gesamt · +' + result.storm.credits + ' CR Aufstieg</p>' : ''}
    ${g.reel?.length ? action('reel', 'Ganzes Rennen ansehen', false, 'play') : ''}
    <div class="raceResult"><div class="summary">
      <span>${title}</span><strong>${formatTime(value)} ${delta}</strong>
      <span>Höchsttempo</span><strong>${Math.round(g.maxSpeed)} km/h</strong>
      <span>Turbofelder</span><strong>${g.pads} / ${g.layout.filter((r) => r.pad).length}</strong>
      <span>Kollisionen</span><strong>${g.hits}</strong>
    </div>
    ${sectors(g, result, trace)}
    ${analysis ? `<p class="fxAnalysis">Ideale Zeit · <b>${formatTime(analysis.ideal)}</b> · ${analysis.loss > 0.005 ? 'Sektor ' + analysis.sector + ' · ' + analysis.loss.toFixed(2).replace('.', ',') + ' s Potenzial' : 'Vier Bestsektoren'}</p>` : ''}
    ${analysis && analysis.loss > 0.005 ? `<button class="strip" data-do="runSector" data-id="${analysis.sector}">Sektor ${analysis.sector} trainieren</button>` : ''}
    ${result.cr ? '<p class="salvo">+' + result.cr + ' CR · Kontostand ' + result.profile.sponsor.credits + ' CR</p>' : ''}
    ${coach(g)}
    ${g.daily ? '<p>Gold 22 s · Silber 25 s · Bronze 29 s</p>' : raceGoals(g)}</div>
    ${g.solo && !g.daily && g.rule === 'classic' && !g.armed ? sharePanel() : ''}
    ${result.prize && paints[g.variant + 2] ? '<p class="prize">Lackierung freigeschaltet · ' + paints[g.variant + 2][0] + '</p>' : ''}
    ${result.saved ? '' : '<p>Speicher gesperrt. Dein Fortschritt bleibt bis zum Schließen dieser Seite erhalten.</p>'}
    <div class="resultActions">${action('restart', 'Nochmal', true, 'redo')}
    ${g.daily ? '' : action('advance', 'Nächste Strecke', false, 'next')}
    ${action('home', 'Hauptmenü')}</div>
  `,
    false,
    g.track.name +
      ' · +' +
      result.xp +
      ' XP · ' +
      (g.armed ? 'Raketenrennen' : g.solo ? 'Zeitfahren' : 'Rennen')
  )
}
export function garageScreen(p, preview, browsing = false) {
  const ok = unlocked(p, preview)
  const startLabel = !ok
    ? 'Vorschau beenden'
    : browsing
      ? 'Mit ' + paints[preview][0] + ' starten'
      : p.solo
        ? 'Zeitfahren'
        : 'Rennen starten'
  $('#garage').innerHTML = `
    <div id="showroom"></div>
    <div class="pitActions"><button id="pitStart">${startLabel}</button></div>
    <small>Fahrverhalten</small>
    <div class="kits">${['Solaris', 'Falcon', 'Titan'].map((s, i) => `<button data-do="kit" data-id="${i}" aria-pressed="${p.chassis === i}">${s}</button>`).join('')}</div>
    <div class="traits">${['Ausgewogen · 464 km/h', 'Agil · 468 km/h', 'Gepanzert · 482 km/h'][p.chassis]}</div>
    <h2>Lack · ${paints[preview][0]}</h2>
    <div class="swatches">${paints
      .map(
        ([name, a, b], i) =>
          `<button data-do="preview" data-id="${i}" aria-label="${name}" aria-pressed="${i === preview}" style="--one:${a};--two:${b}">
      ${!unlocked(p, i) ? icon('lock') : p.paint === i ? icon('check') : ''}</button>`
      )
      .join('')}
    </div>
    <p>${!ok ? 'Erreiche in einem Rennen auf ' + tracks[preview - 2].name + ' einen der ersten drei Plätze.' : browsing ? 'Vorschau · Wird beim Start übernommen' : 'Aktive Lackierung'}</p>
    ${ok && browsing ? action('equip', 'Serienlack übernehmen', false, 'check') : ''}
    ${sponsorButton(p)}
    ${action('back', 'Zurück', false, 'prev')}
  `
}

function scoreboard(p) {
  return (
    '<div class="score standings">' +
    table(p.rounds)
      .map(
        ({ name, i, score }, j) =>
          `<div class="${i === 0 ? 'me' : ''}"><i>${j + 1}</i>${name}<b>${score} Pkt.</b></div>`
      )
      .join('') +
    '</div>'
  )
}
export function cupScreen(p, g, result) {
  const n = p.rounds.length,
    done = n === cupLength
  const rank = table(p.rounds).findIndex((r) => r.i === 0) + 1
  dialog(
    done
      ? rank === 1
        ? 'Pokalsieg!'
        : 'Gesamtplatz ' + rank
      : g
        ? g.position + '. Platz'
        : 'Grand Prix',
    (g ? `<p>${g.track.name} · ${formatTime(g.player.finish)} · +${result.xp} XP</p>` : '') +
      (n
        ? g
          ? '<div class="cupResult">' +
            scoreboard(p) +
            '<div>' +
            sectors(g, result) +
            raceGoals(g) +
            '</div></div>'
          : scoreboard(p)
        : '<p>24 Rennen gegen dieselben 13 Piloten. Auf dem Podium holst du 25, 20 oder 16 Punkte. Auch Platz 14 bringt noch einen Punkt. Bei Gleichstand zählt das letzte Rennen. Dein Fortschritt wird nach jedem Lauf gespeichert.</p>') +
      (result?.prize && paints[n + 1]
        ? '<p class="prize">Neue Lackierung · ' + paints[n + 1][0] + '</p>'
        : '') +
      (result && !result.saved
        ? '<p>Der Speicher ist gesperrt. Fortschritt gilt für diese Sitzung.</p>'
        : '') +
      (done ? '' : '<p class="prize">Als Nächstes · ' + tracks[n].name + '</p>') +
      '<div class="resultActions">' +
      action(
        'runCup',
        done ? 'Neuer Grand Prix' : n ? 'Weiter zum Start' : 'Cup starten',
        true,
        'race'
      ) +
      action(g ? 'home' : 'back', 'Hauptmenü') +
      '</div>',
    !g,
    'Grand Prix · ' + n + ' / ' + cupLength
  )
}
export function careerScreen(p) {
  dialog(
    'Karriere',
    `<div class="summary"><span>Abgeschlossene Läufe</span><strong>${p.starts}</strong><span>Siege</span><strong>${p.wins}</strong><span>Pokale</span><strong>${p.cups}</strong></div>
 <p>Noch ${500 - (p.xp % 500)} XP bis zum nächsten Level. Für jeden neuen Stern gibt es 50 XP.</p>
 ${action('contracts', trophyCount(p.career) + ' / 200 Erfolge · Aufträge', true, 'trophy')}
 ${action('atlas', starCount(p) + ' / ' + tracks.length * 3 + ' Streckenziele', false, 'star')}
 <details class="careerRecords"><summary>Bestzeiten und KI-Training</summary>
 <p>Deine Rivalen lernen auf jeder Strecke aus ihren Spurwechseln und deinem Turboeinsatz. Sie passen ihre Fahrweise auch nach Stufe 10 weiter an.</p>
 <div class="score">${tracks.map((t, i) => `<div>${t.name}<span>KI ${Math.min(10, p.learning[i]?.races ?? 0)}/10</span><b>${formatTime(p.records[i]?.time)}</b></div>`).join('')}</div></details>
 ${action('back', 'Zurück', true)}`,
    true,
    'Level ' + (1 + Math.floor(p.xp / 500)) + ' · ' + p.xp + ' XP'
  )
}

export function dailyScreen(p, g) {
  const date = new Date(g.daily * 86400000).toLocaleDateString('de-DE', { timeZone: 'UTC' })
  const best = p.daily?.day === g.daily ? p.daily.run : null
  dialog(
    'Tagessprint',
    `<p>2,4 km in ${tracks[g.variant].name} mit dem Solaris. Jeden Tag um 00:00 UTC wechseln Kurs und Hindernisse.</p>
 <div class="summary"><span>Gold</span><strong>22 s</strong><span>Silber</span><strong>25 s</strong><span>Bronze</span><strong>29 s</strong></div>
 <p>Deine Tagesbestzeit · ${formatTime(best?.time)}</p>
 ${action('launchDaily', best ? 'Geist schlagen' : 'Sprint starten', true, 'play')}
 ${action('back', 'Zurück')}`,
    true,
    date + ' · Tageskurs'
  )
}

function sectors(g, result, trace) {
  const times = [0, ...g.splitTimes, g.player.finish]
  const old = result.baseline
  const base = old ? [0, ...old.splits, old.time] : null
  return (
    '<div class="sectors">' +
    [1, 2, 3, 4]
      .map((i) => {
        const seconds = times[i] - times[i - 1]
        const delta = trace ? trace.losses[i - 1] / 1000 : base ? seconds - (base[i] - base[i - 1]) : 0
        return `<div>S${i}<b>${seconds.toFixed(2).replace('.', ',')} s</b>${base ? `<span class="${delta > 0 ? 'behind' : ''}">${delta > 0 ? '+' : ''}${delta.toFixed(2).replace('.', ',')}</span>` : ''}</div>`
      })
      .join('') +
    '</div>'
  )
}

const starIcon = (won) =>
  `<span class="star ${won ? 'earned' : ''}" aria-label="${won ? 'Erreicht' : 'Offen'}">${icon('star')}</span>`
const countStars = (bits) => [1, 2, 4].filter((mask) => bits & mask).length
const starCount = (p) => p.stars.reduce((sum, bits) => sum + countStars(bits), 0)

function stunts(track) {
  return ['loop', 'jump']
    .map((type) => {
      const count = track.stunts.filter((s) => s.type === type).length
      const noun =
        type === 'loop' ? (count === 1 ? 'Looping' : 'Loopings') : count === 1 ? 'Sprung' : 'Sprünge'
      return count
        ? `<span class="trick" title="${count} ${noun}" aria-label="${count} ${noun}">${icon(type)}${count}</span>`
        : ''
    })
    .join('')
}

export function trackBadges(p) {
  const track = tracks[p.index]
  return `<span class="difficulty">${track.level}</span>${stunts(track)}
    <span class="stars">${[1, 2, 4].map((bit) => starIcon(p.stars[p.index] & bit)).join('')}</span>`
}

function goals(index, bits, label = '', showStatus = true) {
  return `<span class="goals">${label ? '<b>' + label + '</b>' : ''}
    ${challengesFor(index)
      .map(
        (challenge, j) => `<span>${showStatus ? starIcon(bits & (1 << j)) : ''}${challenge.text}</span>`
      )
      .join('')}</span>`
}

function raceGoals(g) {
  const bits = challengesFor(g.variant).reduce((mask, c, j) => (c.test(g) ? mask | (1 << j) : mask), 0)
  const label =
    'Dieser Lauf · ' +
    countStars(bits) +
    '/3' +
    (g.solo ? '' : ' · KI-Training ' + Math.min(10, g.trainingLevel + (g.trained ? 1 : 0)) + '/10')
  return goals(g.variant, bits, label)
}

// Project the centreline as a miniature plan. Mark the midpoints of each
// airborne section in the same coordinate space as the 3D course.
const previews = []
function courseMap(i) {
  if (previews[i]) return previews[i]
  const t = tracks[i]
  const course = makeCourse(i)
  const samples = Array.from({ length: 161 }, (_, j) => course((j * t.length) / 160).x)
  const scale = 15 / Math.max(1, ...samples.map(Math.abs))
  const points = samples.map((x, j) => j * 1.5 + ',' + (21 + x * scale).toFixed(1)).join(' ')
  const markers = t.stunts
    .map(({ type, s, length }) => {
      const mid = s + length / 2
      const x = ((240 * mid) / t.length).toFixed(1)
      const y = (21 + course(mid).x * scale).toFixed(1)
      return type === 'loop'
        ? `<circle cx="${x}" cy="${y}" r="4"/>`
        : `<path transform="translate(${x} ${y})" d="M-4 3 0-4 4 3Z"/>`
    })
    .join('')
  return (previews[i] =
    `<svg viewBox="0 0 240 42" preserveAspectRatio="none" aria-hidden="true" class="courseMap">
    <polyline points="${points}" stroke-width="7" stroke="currentColor" opacity=".16" fill="none"/>
    <polyline points="${points}" stroke-width="2" stroke="currentColor" fill="none"/>
    <g fill="var(--ink)" stroke="white" stroke-width="2">${markers}</g>
  </svg>`)
}

export function atlasScreen(p) {
  const filters = [
    ['all', 'Alle'],
    ['loop', 'Loopings'],
    ['jump', 'Sprünge'],
    ['open', 'Offen'],
    ['favorites', 'Favoriten']
  ]
  const views = filters
    .map(([id, label], i) => `<button data-filter="${id}" aria-pressed="${!i}">${label}</button>`)
    .join('')
  const choices = tracks
    .map(
      (t, i) => `
    <div class="trackEntry">
    <button data-do="pick" data-id="${i}" class="courseCard theme${t.theme}" aria-pressed="${i === p.index}">
      <span class="courseHead"><i>${String(i + 1).padStart(2, '0')}</i><strong>${t.name}</strong>${i === p.index ? icon('check') : ''}</span>
      ${courseMap(i)}
      <span class="courseInfo">${worlds[t.world]} · ${t.level} · ${(t.length / 1000).toFixed(1).replace('.', ',')} km ${stunts(t)}</span>
      ${getRecord(p, i) ? `<span class="atlasTime">${p.solo ? 'Solo' : 'Rennen'} · ${formatTime(getRecord(p, i).time)}</span>` : ''}
      ${goals(i, p.stars[i])}
    </button>
    <button class="favorite" aria-label="Favorit · ${t.name}" aria-pressed="${p.favoriteTracks.includes(i)}">${icon('heart')}</button>
    </div>`
    )
    .join('')
  dialog(
    'Strecke wählen',
    `<div class="trackTools">
    <input type="search" id="trackSearch" aria-label="Strecke nach Name oder Nummer suchen" placeholder="Name oder Nummer" autocomplete="off">
    <select id="worldFilter" aria-label="Welt auswählen"><option value="-1">Alle Welten</option>${worlds.map((w, i) => '<option value="' + i + '">' + w + '</option>').join('')}</select>
    <select id="levelFilter" aria-label="Schwierigkeit"><option value="-1">Alle Stufen</option>${['Leicht', 'Mittel', 'Schwer', 'Profi'].map((l, i) => '<option value="' + i + '">' + l + '</option>').join('')}</select>
    </div>
    <div class="filters" role="group" aria-label="Strecken filtern">${views}</div>
    <div class="atlas">${choices}</div>
    <div class="allStars" hidden><p></p><button class="strip" id="resetTracks">Alle Strecken anzeigen</button></div>
    <div class="trackCount" role="status"></div>`,
    true,
    tracks.length + ' Strecken · ' + starCount(p) + ' / ' + tracks.length * 3 + ' Sterne'
  )
  const atlas = contents.querySelector('.atlas')
  const tabs = contents.querySelectorAll('[data-filter]')
  const world = contents.querySelector('#worldFilter')
  const level = $('#levelFilter')
  const search = $('#trackSearch')
  const empty = $('.allStars')
  const count = $('.trackCount')
  let type = 'all'
  const entries = [...atlas.children]
  function filter(reset = true) {
    const matches = matchingTracks(
      { search: search.value, world: +world.value, difficulty: +level.value, type },
      p
    )
    const visible = new Set(matches)
    entries.forEach((card, i) => {
      card.hidden = !visible.has(i)
    })
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.filter === type)))
    empty.hidden = matches.length !== 0
    empty.querySelector('p').textContent =
      type === 'favorites' && !p.favoriteTracks.length
        ? 'Markiere deine Lieblingsstrecken mit dem Herz.'
        : 'Keine passende Strecke gefunden.'
    count.textContent = matches.length + ' / ' + tracks.length + ' Strecken'
    if (reset) atlas.scrollTop = 0
    return matches
  }
  for (const tab of tabs)
    tab.onclick = () => {
      type = tab.dataset.filter
      filter()
    }
  world.onchange = level.onchange = search.oninput = () => filter()
  $('#resetTracks').onclick = () => {
    search.value = ''
    world.value = level.value = '-1'
    type = 'all'
    filter()
    tabs[0].focus()
  }
  search.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault()
    atlas.querySelector('.trackEntry:not([hidden]) .courseCard')?.click()
  }
  entries.forEach((entry, i) => {
    const heart = entry.querySelector('.favorite')
    heart.onclick = () => {
      const added = !p.favoriteTracks.includes(i)
      p.favoriteTracks = added ? [...p.favoriteTracks, i] : p.favoriteTracks.filter((id) => id !== i)
      heart.setAttribute('aria-pressed', String(added))
      const matches = filter(false)
      if (!save(p)) count.textContent = 'Favoriten nur für diese Sitzung gespeichert'
      if (entry.hidden) {
        const next = matches.find((id) => id > i) ?? matches.at(-1)
        const focus = entries[next]?.querySelector('.favorite') ?? $('#resetTracks')
        focus.focus()
      }
    }
  })
  filter()
  const active = entries[p.index].querySelector('.courseCard')
  active.focus({ preventScroll: true })
  active.scrollIntoView({ block: 'start' })
}
