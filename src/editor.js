import { tracks } from './course.js'
import { layoutFor, Race } from './race.js'

const storageKey = 'solar-editor-v1'
let draft
export function importCourse(text) {
  draft = parseCode(text)
}
export function selectedCourse() {
  return shareCode(parseCode(draft ? shareCode(draft) : localStorage.getItem(storageKey)))
}
const sides = [0, 1, 2]
const inLoop = (v, s) =>
  tracks[v].stunts.some((a) => a.type === 'loop' && s >= a.s && s <= a.s + a.length)
function check(ok) {
  if (!ok) throw new Error('Streckencode ungültig.')
}
export function createDraft(v, seed = tracks[v]?.seed) {
  check(Number.isInteger(v) && !!tracks[v] && Number.isInteger(seed) && seed >= 0 && seed <= 999999)
  return { v, seed, rows: layoutFor(v, { ...tracks[v], seed }) }
}
// One character per gate. Bits 0–2 mark walls, bits 3–4 mark the sole turbo lane.
function stamp(text) {
  let n = 0
  for (const c of text) n = (n * 31 + c.charCodeAt(0)) % 46656
  return n.toString(36).padStart(3, '0')
}
export function shareCode(d) {
  const gates = d.rows
    .map((r) =>
      ((r.pad ? (r.lane + 1) * 8 : 0) + r.walls.reduce((n, j) => n | (1 << j), 0)).toString(36)
    )
    .join('')
  const prefix = ['sr4', d.v, d.seed, gates].join('-')
  return (prefix + '-' + stamp(prefix)).toUpperCase()
}
export function parseCode(text) {
  check(typeof text === 'string' && text.length <= 150)
  const code = text.trim().toLowerCase()
  check(/^sr4-\d{1,2}-\d{1,6}-[0-9a-v]{1,90}-[0-9a-z]{3}$/.test(code))
  check(stamp(code.slice(0, -4)) === code.slice(-3))
  const [, id, seed, gates] = code.split('-')
  const d = createDraft(+id, +seed)
  check(gates.length === d.rows.length)
  d.rows.forEach((r, i) => {
    const n = parseInt(gates[i], 36)
    const lane = (n >> 3) - 1
    const walls = sides.filter((j) => n & (1 << j))
    check(walls.length < 3 && !walls.includes(lane) && (!inLoop(d.v, r.s) || !walls.length))
    r.walls = walls
    r.pad = lane >= 0
    r.lane = r.pad ? lane : sides.find((j) => !walls.includes(j))
  })
  return d
}
export function place(d, i, j, tool) {
  const r = d.rows[i]
  check(!!r && sides.includes(j) && ['pad', 'wall', 'erase'].includes(tool))
  const walls = r.walls.filter((k) => k !== j)
  if (tool === 'wall') {
    if (inLoop(d.v, r.s)) return 'Im Looping sind nur Turbofelder erlaubt.'
    if (walls.length === 2) return 'Eine Spur muss frei bleiben.'
    walls.push(j)
  }
  if (tool === 'pad') {
    r.lane = j
    r.pad = true
  } else if (r.lane === j) r.pad = false
  r.walls = walls
  if (!r.pad) r.lane = sides.find((k) => !walls.includes(k))
  return ''
}
export function customRace(d) {
  const game = new Race(d.v, undefined, true)
  game.custom = true
  game.layout = parseCode(shareCode(d)).rows
  game.reset()
  return game
}
export function editorScreen(profile, dialog, launch) {
  let d = draft ?? createDraft(profile.index)
  const undo = []
  let tool = 'pad'
  dialog(
    'Streckeneditor',
    `<div id="layoutLab">
 <div>
 <div class="labSeed"><label>Vorlage<select id="labTrack">${tracks.map((t, i) => '<option value="' + i + '">' + (i + 1) + ' · ' + t.name + '</option>').join('')}</select></label>
 <label>Startwert<input id="labSeed" type="number" min="0" max="999999" step="1"></label>
 <button id="labRandom">Mischen</button></div>
 <div class="labTools"><button data-brush="pad" aria-pressed="true">Turbo</button><button data-brush="wall" aria-pressed="false">Barriere</button><button data-brush="erase" aria-pressed="false">Löschen</button></div>
 <div class="labRow labHead"><b>Meter</b><b>Links</b><b>Mitte</b><b>Rechts</b></div>
 <div id="labRows"></div></div>
 <div>
 <div id="labCount"></div>
 <p>Wähle ein Werkzeug und tippe auf eine Spur. Ein neuer Startwert verteilt alle Hindernisse neu.</p>
 <div class="labTools"><button id="labUndo">Zurücknehmen</button><button id="labClean">Leeren</button></div>
 <div class="labTools"><button id="labSave">Speichern</button><button id="labLoad">Laden</button></div>
 <label>Streckencode<input id="labCode" spellcheck="false" autocomplete="off" maxlength="150"></label>
 <div class="labTools"><button id="labCopy">Kopieren</button><button id="labRead">Importieren</button></div>
 <p id="labInfo" role="status"></p>
 <button class="strip primary" id="labRace">Testflug</button>
 </div></div>`,
    true,
    'Eigener Kurs · Ohne Wertung'
  )
  const $ = (id) => document.getElementById('lab' + id)
  const lanes = ['Links', 'Mitte', 'Rechts']
  function cell(r, j, b) {
    const kind = r.walls.includes(j) ? 'wall' : r.pad && r.lane === j ? 'pad' : 'erase'
    b.dataset.cell = kind
    b.textContent = kind === 'wall' ? '▰' : kind === 'pad' ? '❯❯' : '·'
    b.setAttribute(
      'aria-label',
      r.s + ' m · ' + lanes[j] + ' · ' + { wall: 'Barriere', pad: 'Turbo', erase: 'Frei' }[kind]
    )
  }
  function info(msg) {
    $('Info').textContent = msg
  }
  function sync() {
    draft = d
    $('Undo').disabled = !undo.length
    $('Code').value = shareCode(d)
    $('Count').textContent =
      d.rows.filter((r) => r.pad).length +
      ' Turbo · ' +
      d.rows.reduce((n, r) => n + r.walls.length, 0) +
      ' Barrieren'
    info('')
  }
  function remember() {
    if (undo.length >= 50) undo.shift()
    undo.push(shareCode(d))
  }
  function draw(next, record = true) {
    if (record) remember()
    d = next
    $('Track').value = d.v
    $('Seed').value = d.seed
    $('Rows').replaceChildren()
    d.rows.forEach((r, i) => {
      const line = document.createElement('div')
      line.className = 'labRow'
      const label = document.createElement('span')
      label.textContent = r.s + (inLoop(d.v, r.s) ? ' ⟳' : '')
      line.append(label)
      for (const j of sides) {
        const b = document.createElement('button')
        cell(r, j, b)
        b.onclick = () => {
          const previous = shareCode(d)
          const error = place(d, i, j, tool)
          if (error) {
            info(error)
            return
          }
          if (previous !== shareCode(d)) {
            undo.push(previous)
            if (undo.length > 50) undo.shift()
          }
          for (const k of sides) cell(r, k, line.children[k + 1])
          sync()
        }
        line.append(b)
      }
      $('Rows').append(line)
    })
    $('Rows').scrollTop = 0
    sync()
  }
  draw(d, false)
  const brushes = document.querySelectorAll('#layoutLab [data-brush]')
  for (const b of brushes)
    b.onclick = () => {
      tool = b.dataset.brush
      brushes.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    }
  $('Track').onchange = () => draw(createDraft(+$('Track').value))
  $('Seed').onchange = () => {
    if (!$('Seed').value || !$('Seed').checkValidity()) {
      info('Wähle eine ganze Zahl von 0 bis 999999.')
      $('Seed').value = d.seed
    } else draw(createDraft(d.v, +$('Seed').value))
  }
  $('Random').onclick = () => draw(createDraft(d.v, Math.floor(Math.random() * 1000000)))
  $('Undo').onclick = () => {
    if (undo.length) draw(parseCode(undo.pop()), false)
  }
  $('Clean').onclick = () =>
    draw({ ...d, rows: d.rows.map((r) => ({ ...r, walls: [], pad: false, lane: 1 })) })
  $('Save').onclick = () => {
    try {
      localStorage.setItem(storageKey, shareCode(d))
      info('Im Browser gespeichert.')
    } catch {
      info('Speicher gesperrt. Kopiere den Code zur Sicherung.')
    }
  }
  $('Load').onclick = () => {
    try {
      draw(parseCode(localStorage.getItem(storageKey)))
      info('Kurs geladen.')
    } catch {
      info('Kein gültiger Kurs gespeichert.')
    }
  }
  $('Read').onclick = () => {
    try {
      draw(parseCode($('Code').value))
      info('Kurs importiert.')
    } catch {
      info('Ungültiger Code. Bitte vollständig einfügen.')
    }
  }
  $('Copy').onclick = async () => {
    const input = $('Code'),
      status = $('Info')
    input.value = shareCode(d)
    input.focus()
    input.select()
    try {
      await navigator.clipboard.writeText(input.value)
      status.textContent = 'Code kopiert.'
    } catch {
      status.textContent = 'Markierten Code manuell kopieren.'
    }
  }
  $('Race').onclick = () => launch(customRace(d))
}
