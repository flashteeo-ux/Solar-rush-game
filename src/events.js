import { extraModes } from './extra.js'
import { twinCount } from './twin.js'
import { dialog } from './panels.js'
import { tracks } from './course.js'
import { icon } from './icons.js'

export const isSpecial = (g) =>
  !!g.armed ||
  Object.hasOwn(extraModes, g.rule) ||
  ['team', 'boss', 'elimination', 'royale', 'squad', 'extreme'].includes(g.rule)
export function modeScreen(profile) {
  const lessons = twinCount(profile, profile.index)
  const events = [
    [
      'free',
      'globe',
      'Freiflug · Nova City',
      'Erkunde die Stadt. Turbo steigt, Bremse sinkt. Finde alle zwölf Ringe.'
    ],
    [
      'royale',
      'trophy',
      'Battle Royale',
      '14 Piloten. Bei jedem Schnitt fliegt der Letzte raus. Bleib als Einziger übrig.'
    ],
    [
      'squad',
      'rocket',
      'Teamkampf · 4 gegen 4',
      'Dein Team ist Gold. Jeder Raketentreffer bringt zwei Zusatzpunkte.'
    ],
    ['extreme', 'fast', 'Extremrennen', 'Weiche Lava, Tornados und einstürzenden Türmen aus.'],
    [
      'endless',
      'time',
      'Endlosrennen',
      'Direkt zur nächsten Strecke. Die Kontrollzeiten werden immer knapper.'
    ],
    ['stats', 'star', 'Pilotenpass', 'Tagesbonus, Saisonziele, Fahrzeuglevel und Legenden.'],
    [
      'flux',
      'boost',
      'Flux-Liga',
      'Zwölf Duelle in drei Klassen. Triff drei Ringe in Folge und zünde den Extraschub.'
    ],
    ['rocket', 'rocket', 'Raketenrennen', 'E feuert, Q schützt. Turbofelder laden Munition nach.'],
    [
      'practice',
      'track',
      'Sektortraining',
      'Übe einen Streckenabschnitt gegen deinen Geist. Fliegender Start und eigene Bestzeiten.'
    ],
    [
      'duels',
      'time',
      'Geisterduell',
      'Teile deine Zeit als Link oder schlage den Geist eines Freundes.'
    ],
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
  const tabs = {
    all: 'Alle',
    horizon: 'Horizon',
    kampf: 'Action',
    rennen: 'Rennen',
    liga: 'Karriere',
    extra: 'Extras'
  }
  const group = (id) =>
    ['free', 'endless', 'royale', 'squad', 'extreme', 'stats'].includes(id)
      ? 'horizon'
      : ['rocket', 'pursuit', 'elimination', 'boss'].includes(id)
        ? 'kampf'
        : ['flux', 'daily', 'cup', 'contracts', 'storm'].includes(id)
          ? 'liga'
          : ['editor', 'twin'].includes(id)
            ? 'extra'
            : 'rennen'
  dialog(
    'Spielmodi',
    '<div class="modeTabs" role="group" aria-label="Spielmodi filtern">' +
      Object.entries(tabs)
        .map(([id, name]) => `<button data-tab="${id}" aria-pressed="${id === 'all'}">${name}</button>`)
        .join('') +
      '</div><div class="eventList">' +
      events
        .map(
          ([id, sym, title, desc]) =>
            '<button data-group="' +
            group(id) +
            '" data-do="' +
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
    '10.4 · ' + tracks[profile.index].name
  )
  const tabsUI = document.querySelectorAll('.modeTabs button')
  for (const el of tabsUI)
    el.onclick = () => {
      for (const tab of tabsUI) tab.setAttribute('aria-pressed', String(el === tab))
      for (const btn of document.querySelectorAll('.eventList button'))
        btn.hidden = el.dataset.tab !== 'all' && el.dataset.tab !== btn.dataset.group
    }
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
    (g.rule === 'royale' ? 'Battle Royale · ' : 'Eliminator · ') + g.track.name
  )
}
