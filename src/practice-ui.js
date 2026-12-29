import { trainingMedal } from './practice-medals.js'
import { tracks } from './course.js'
import { formatTime } from './profile.js'
import { section } from './practice.js'
import './practice.css'

const seconds = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s'
export function practiceMenu(profile, dialog) {
  const { index, training } = profile
  const track = tracks[index]
  const cards = [1, 2, 3, 4]
    .map((sector) => {
      const { start, end, key } = section(index, sector)
      const medal = trainingMedal(key, training[key])
      const stunts = track.stunts.filter((a) => a.s < end && a.s + a.length > start)
      const loops = stunts.filter((a) => a.type === 'loop').length
      const jumps = stunts.length - loops
      const features = [
        loops && loops + (loops === 1 ? ' Looping' : ' Loopings'),
        jumps && jumps + (jumps === 1 ? ' Sprung' : ' Sprünge')
      ].filter(Boolean)
      return `<button data-do="runSector" data-id="${sector}">
    <span>S${sector}</span><b>${(sector - 1) * 25}–${sector * 25} %</b>
    <em>${features.join(' · ') || 'Kurven & Spurwahl'}</em>
    <strong>${training[key] ? formatTime(training[key] / 1000) : 'Starten →'}</strong>
    <small data-medal="${medal.name}">${medal.name ? '◆ ' + medal.name : medal.goal + ' · ' + seconds(medal.target)}</small></button>`
    })
    .join('')
  dialog(
    'Sektortraining',
    `<p>324 km/h · 65 % Turbo. Ab Versuch zwei fliegt dein bester Geist dieser Sitzung mit.</p>
    <div id="trainingGrid">${cards}</div>
    <button class="option" data-do="showLine" aria-pressed="${profile.showLine}"><span>Trainingslinie</span><b>${profile.showLine ? 'An' : 'Aus'}</b></button>
    <p>${Object.keys(training).length} / ${tracks.length * 4} Sektoren · Ohne XP und Rangliste</p>
    <button class="strip" data-do="modes">Spielmodi</button>`,
    true,
    track.name + ' · ' + track.length / 4 + ' m pro Sektor'
  )
}

export function practiceResult(g, result, saved, dialog) {
  const { best, ms, previous, record } = result
  const sector = g.practice.sector
  const medal = trainingMedal(g.practice.key, record)
  const goal = medal.name === 'Gold' ? 'Gold geschafft' : medal.goal + ' in ' + seconds(medal.target)
  const gap = record - medal.target
  const pads = g.layout.filter((e) => e.pad).length
  const delta = previous ? ((ms - previous) / 1000).toFixed(3).replace('.', ',') : ''
  const hint = g.hits
    ? 'Lenke vor der nächsten Sperre früher gegen. Die Spurvorschau zeigt die freie Seite.'
    : g.pads < pads
      ? 'Nimm die türkisen Felder mit. Auf den Geraden dazwischen kannst du Turbo einsetzen.'
      : g.energy > 35
        ? 'Nutze die restliche Energie vor der Ziellinie.'
        : 'Saubere Linie. Versuche, den Drift-Boost auf der Geraden auszulösen.'
  dialog(
    best ? 'Trainingsbestzeit' : 'Sektor geschafft',
    `
    <div class="summary"><span>Zeit</span><strong>${formatTime(ms / 1000)}</strong>
    <span>Bestzeit</span><strong>${formatTime(record / 1000)}</strong>
    ${previous ? `<span>Abstand zur alten Bestzeit</span><strong>${ms > previous ? '+' : ''}${delta} s</strong>` : ''}
    <span>Beste Medaille</span><strong data-medal="${medal.name}">${medal.name || '–'}</strong>
    <span>Turbofelder</span><strong>${g.pads} / ${pads}</strong>
    <span>Kollisionen</span><strong>${g.hits}</strong></div>
    <p class="trainingGoal">${goal}${gap > 0 ? ' · Noch ' + (gap / 1000).toFixed(3).replace('.', ',') + ' s' : ''}</p>
    <p>${hint}</p>${saved ? '' : '<p>Speicher voll. Die Zeit bleibt nur in dieser Sitzung.</p>'}
    <div id="trainingActions">
    ${g.practice.challenge ? '<button class="strip" data-do="duelRematch">Zurück zum Duell</button>' : ''}
    <button class="strip primary" data-do="restart">Gegen Trainingsgeist</button>
    <button class="strip" data-do="runSector" data-id="${(sector % 4) + 1}">Weiter zu Sektor ${(sector % 4) + 1}</button>
    <button class="strip" data-do="practice">Sektor wählen</button>
    <button class="strip" data-do="reel">Wiederholung</button>
    <button class="strip" data-do="home">Hauptmenü</button></div>`,
    false,
    g.track.name + ' · Training S' + sector
  )
}
