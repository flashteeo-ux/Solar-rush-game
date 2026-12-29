import { tracks } from './course.js'
import { formatTime } from './profile.js'
import { decodeDuel, encodeDuel } from './duel.js'
import './duel.css'

const live = 'https://solar-rush-world-series-24.ict-bz-blj-0425.chatgpt.site/'
export function sharePanel() {
  return `<div class="duelShare">
    <button class="strip" type="button" data-do="shareDuel">Geist teilen</button>
    <div hidden>
      <label>Duell-Link<input readonly aria-label="Duell-Link"></label>
      <p role="status"></p>
      <button class="strip" data-do="copyDuel">Link kopieren</button>
    </div>
  </div>`
}

export function shareDuel(index, run, copy = false) {
  const root = document.querySelector('.duelShare')
  if (!root) return
  const box = root.querySelector('div')
  const status = root.querySelector('p')
  const input = root.querySelector('input')
  if (!copy) {
    box.hidden = !box.hidden
    if (box.hidden) return
    const code = encodeDuel(index, run)
    if (!code) {
      box.innerHTML = '<p>Keine vollständige Aufnahme vorhanden. Fahre ein neues Zeitfahren.</p>'
      return
    }
    input.value = live + '#duell=' + code
    status.textContent =
      'Der Link enthält Strecke, Zeit und Fahrspur. Du entscheidest, wem du ihn schickst.'
    box.scrollIntoView({ block: 'nearest' })
    input.select()
    return
  }
  input.select()
  const done = () => {
    status.textContent = 'Link kopiert. Öffne ihn auf einem anderen Gerät oder teile ihn mit Freunden.'
  }
  const fallback = () => {
    status.textContent = 'Der Link ist markiert. Wähle „Kopieren“ auf deinem Gerät.'
  }
  if (!navigator.clipboard?.writeText) fallback()
  else navigator.clipboard.writeText(input.value).then(done, fallback)
}

export function duelMenu(profile, dialog, invitation, launch) {
  const best = profile.soloRecords[profile.index]
  dialog(
    'Geisterduell',
    `
  <div id="duel">
    <p>Schick Freunden deinen Flug oder tritt gegen eine geteilte Zeit an. Jeder fährt, wann er möchte.</p>
    <form>
      <label for="duelCode">Duell-Link einfügen</label>
      <input id="duelCode" type="text" maxlength="16400" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="https://…/#duell=sr1-…" aria-describedby="duelStatus">
      <p id="duelStatus" role="status"></p>
      <button class="strip primary" type="submit" disabled>Duell starten</button>
    </form>
    <div class="duelSelf">
      <small>Dein Zeitfahren</small>
      <b>${tracks[profile.index].name}</b>
      <strong>${best ? formatTime(best.time) : 'Noch keine Zeit'}</strong>
    </div>
    ${best?.replay ? sharePanel() : ''}
    <button class="strip ${!invitation && !best?.replay ? 'primary' : ''}" data-do="duelTrial">Zeitfahren starten</button>
    <button class="strip" data-do="atlas">Strecke wählen</button>
    <p>Nur dein eigener Lauf kann deine Bestzeit verbessern. Jeder mit dem Link kann mitfahren. Das Duell zählt nicht für die Weltrangliste.</p>
  </div>`,
    true,
    'Einzelspieler · Gegen Freunde'
  )
  const form = document.querySelector('#duel form')
  const field = form.querySelector('input')
  const button = form.querySelector('button')
  const status = form.querySelector('p')
  const preview = () => {
    const ghost = decodeDuel(field.value)
    button.disabled = !ghost
    status.classList.toggle('valid', !!ghost)
    status.textContent = ghost
      ? tracks[ghost.index].name + ' · ' + formatTime(ghost.time)
      : field.value
        ? 'Ungültiger oder unvollständiger Link.'
        : ''
  }
  field.value = invitation || ''
  field.oninput = preview
  form.onsubmit = (e) => {
    e.preventDefault()
    const ghost = decodeDuel(field.value)
    if (ghost) launch(ghost)
  }
  preview()
  if (!button.disabled) button.focus({ preventScroll: true })
}

export function duelGraph(trace) {
  if (!trace) return ''
  const { lead, sector, loss } = trace
  const range = Math.max(50, ...lead.map(Math.abs))
  const y = (v) => (44 - (39 * v) / range).toFixed(2)
  const curve = 'M' + lead.map((v, i) => i * 4 + ',' + y(v)).join(' L')
  const end = lead.at(-1)
  const note = sector
    ? 'Sektor ' + sector + ' · ' + (loss / 1000).toFixed(2).replace('.', ',') + ' s verloren'
    : 'Kein Sektor verloren'
  return `<div class="duelGraph">
    <div><strong>Zeitabstand</strong><span>Vorsprung</span><span>Rückstand</span></div>
    <svg role="img" aria-label="Abstand zum Geist über vier Sektoren. ${note}" viewBox="0 0 400 88" preserveAspectRatio="none">
      <defs>
        <linearGradient gradientUnits="userSpaceOnUse" id="gapInk" x1="0" y1="0" x2="0" y2="88">
        <stop offset=".5" stop-color="#60f6ff"/><stop offset=".5" stop-color="#ff9269"/></linearGradient>
      </defs>
      ${sector ? `<rect x="${(sector - 1) * 100}" width="100" height="88" fill="#ffbe54" opacity=".09"/>` : ''}
      <path d="M100 0V88 M200 0V88 M300 0V88" stroke="#ffffff45" stroke-dasharray="3 3"/>
      <path d="M0 44H400" stroke="#d5e3f677"/>
      <path d="${curve} L400 44H0Z" fill="url(#gapInk)" opacity=".19"/>
      <path d="${curve}" fill="none" stroke="url(#gapInk)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      <circle cx="400" cy="${y(end)}" r="3" fill="white"/>
    </svg>
    <div class="duelAxis">${[1, 2, 3, 4].map((n) => `<b class="${n === sector ? 'focusSector' : ''}">S${n}</b>`).join('')}</div>
    ${sector ? `<button class="strip" data-do="runSector" data-id="${sector}">Sektor ${sector} trainieren · ${(loss / 1000).toFixed(2).replace('.', ',')} s verloren</button>` : '<p>Kein Sektor verloren</p>'}
  </div>`
}
