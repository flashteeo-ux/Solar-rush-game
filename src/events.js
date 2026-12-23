import { extraModes } from './extra.js'
import { twinCount } from './twin.js'
import { dialog } from './panels.js'
import { tracks } from './course.js'
import { icon } from './icons.js'

export const isSpecial = (g) =>
  !!g.armed || Object.hasOwn(extraModes, g.rule) || ['team', 'boss', 'elimination'].includes(g.rule)
export function modeScreen(profile) {
  const lessons = twinCount(profile, profile.index)
  const events = [
    [
      'flux',
      'boost',
      'Flux-Liga · Neu',
      'Zwölf Duelle in drei Klassen. Triff drei Ringe in Folge und zünde den Extraschub.'
    ],
    ['rocket', 'rocket', 'Raketenrennen', 'E feuert, Q schützt. Turbofelder laden Munition nach.'],
    ['daily', 'time', 'Tagessprint', 'Täglich ein neuer 2,4-km-Kurs mit Medaillen und Bestzeit.'],
    [
      'cup',
      'trophy',
      'Grand Prix',
      profile.rounds.length === 24
        ? 'Ergebnis und neuer Cup'
        : profile.rounds.length
          ? profile.rounds.length + ' / 24 Rennen · Meisterschaft fortsetzen'
          : '24 Rennen · Neue Meisterschaft'
    ],
    ['team', 'globe', 'Teamrennen', 'Gold gegen Cyan · Die Punkte aller sieben Piloten zählen.'],
    ['elimination', 'time', 'Eliminator', 'Bei jeder Zwischenwertung scheiden zwei Gleiter aus.'],
    ['boss', 'boost', 'Duell gegen Apex', 'Schlage den Spitzenpiloten im direkten Duell.'],
    ...Object.entries(extraModes).map(([key, value]) => [key, ...value]),
    ['pursuit', 'fast', 'Verfolgung', 'Entkomme den Patrouillen mit Spurwechseln und Turbo.'],
    ['relay', 'time', 'Endlos-Staffel', 'Passiere die Kontrollpunkte, bevor die Zeit abläuft.'],
    [
      'twin',
      'car',
      'KI-Zwilling',
      lessons
        ? lessons + ' Trainingsläufe · Schlage dein eigenes Fahrprofil.'
        : 'Schließe ein Rennen oder Zeitfahren auf dieser Strecke ab.'
    ],
    [
      'editor',
      'track',
      'Streckeneditor',
      'Versetze Barrieren und Turbofelder. Teile deinen Kurs per Code.'
    ],
    ['contracts', 'star', 'Aufträge & Erfolge', 'Tagesziele, Wochenaufträge und deine Trophäen.']
  ]
  dialog(
    'Spielmodi',
    '<div class="eventList">' +
      events
        .map(
          ([id, sym, title, desc]) =>
            '<button data-do="' +
            id +
            '">' +
            icon(sym) +
            '<span><b>' +
            title +
            '</b>' +
            desc +
            '</span></button>'
        )
        .join('') +
      '</div><p>Im Teamrennen, Eliminator und Duell verdienst du Turbo durch kontrollierte Drifts.</p>',
    true,
    tracks[profile.index].name
  )
}
export function knockoutScreen(g) {
  dialog(
    'Ausgeschieden',
    '<p>Platz ' +
      g.position +
      ' von 14 · ' +
      Math.floor(g.player.s) +
      ' m</p><button class="strip primary" data-do="restart">Nochmal</button><button class="strip" data-do="home">Hauptmenü</button>',
    false,
    'Eliminator · ' + g.track.name
  )
}
