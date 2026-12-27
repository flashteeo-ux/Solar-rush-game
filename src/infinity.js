import { tracks } from './course.js'
import { icon } from './icons.js'
export const skills = { rookie: 'Einsteiger', sport: 'Sport', elite: 'Elite' }
export function combatBrief(profile, dialog) {
  dialog(
    'Raketenrennen',
    `
    <div class="brief5">
      <div>${icon('rocket')}<span><strong>E · Rakete</strong>Feuere auf das markierte Ziel. Turbofelder füllen dein Magazin auf.</span></div>
      <div>${icon('shield')}<span><strong>Q · Schild</strong>Schütze dich bei Raketenalarm oder wechsle kurz vor dem Einschlag die Spur.</span></div>
    </div>
    <p>Gamepad · X und Y &nbsp; / &nbsp; Touch · Symbole antippen</p>
    <button class="option" data-do="skill">KI-Stärke<b>${skills[profile.skill]}${icon('next')}</b></button>
    <button class="strip primary" data-do="launchRocket">${icon('race')}Gegen KI starten</button>
    <button class="strip" data-do="rocketOnline">${icon('globe')}Online mit Freunden</button>
    <p>14 Piloten offline · 8 online mit KI</p>`,
    true,
    tracks[profile.index].name
  )
}
const $ = (s) => document.querySelector(s)
function label(id, text) {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}
export function combatHud(g) {
  const c = g.combat
  const alarm = c.incoming != null && c.shield <= 0
  label(
    '#danger',
    alarm
      ? 'Raketenalarm · ' + Math.max(0, c.incoming).toFixed(1).replace('.', ',') + ' s'
      : c.shield > 0
        ? 'Schild aktiv'
        : ''
  )
  $('#arsenal').classList.toggle('incoming', alarm)
  label(
    '#chargeLabel',
    c.shield > 0 ? 'Aktiv' : c.charge >= 1 ? 'Schild' : Math.floor(c.charge * 100) + ' %'
  )
  label('#ammoLabel', c.ammo + ' / 4')
  $('[data-hold=fire] i').style.transform =
    'scaleX(' + Math.max(0, 1 - c.cooldown / (g.online ? 1.5 : 1.25)) + ')'
  $('[data-hold=shield] i').style.transform =
    'scaleX(' + (c.shield > 0 ? c.shield / 1.2 : c.charge) + ')'
  if (!g.online?.squad)
    label('#lapInfo', !c.ammo ? 'Munition leer' : c.target ? 'Ziel · ' + c.target.name : 'Zielsuche')
}
export function coach(g) {
  if (g.daily) return ''
  const c = g.combat
  const missed = g.layout.filter((r) => r.pad && !r.used)
  const wall = g.layout.find((r) => r.hit)
  const msg =
    c?.received > 1
      ? 'Nutze bei Raketenalarm den Schild erst kurz vor dem Einschlag.'
      : wall
        ? 'Wechsle vor Meter ' +
          wall.s +
          ' auf die ' +
          ['linke', 'mittlere', 'rechte'][wall.lane] +
          ' Spur.'
        : missed.length
          ? 'Bei Meter ' +
            missed[0].s +
            ' liegt ein verpasstes Turbofeld ' +
            ['links', 'in der Mitte', 'rechts'][missed[0].lane] +
            '.'
          : g.hits
            ? 'Lenke beim Kurvenausgang früher zurück, um die Bande zu meiden.'
            : g.energy > 30
              ? 'Dir blieb Turbo übrig. Zünde ihn vor der letzten Geraden.'
              : 'Saubere Linie! Probiere als Nächstes eine schnellere KI-Stufe.'
  return (
    (c
      ? '<p class="salvo">' +
        c.hits +
        ' Treffer · ' +
        c.blocks +
        ' abgewehrt · ' +
        c.dodges +
        ' ausgewichen</p>'
      : '') +
    '<p class="coach"><b>Boxenfunk</b> · ' +
    msg +
    '</p>'
  )
}
