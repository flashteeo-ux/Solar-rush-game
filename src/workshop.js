import { lock, logbook } from './progress.js'
import { encodeLook } from './finish-code.js'
import { models as airframes, firstCar, cars } from './airframes.js'
// Four independent paint channels: upper hull, lower hull, accents, plasma.
// Factory paints are unlocked separately and remain available when disabled.
export const liveries = [
  ['Solar Flare', 'ff4d09', '241c2b', 'ffcb55', 'ffd766'],
  ['Arctic Ice', 'ecf6fb', '185c83', 'ff6c24', '85faff'],
  ['Radar Green', '50ed36', '152925', 'f6fe88', '62ff62'],
  ['Blackbird', '14172b', '313444', 'ff4053', 'ff172f'],
  ['Midnight Oil', '263654', '111625', '60dec1', '42fff5'],
  ['Neon Lotus', 'a62390', '31144b', 'cffff1', 'ff54f8'],
  ['Tiger Stripe', 'f89116', '241927', 'fff7de', 'ffa40a'],
  ['Royal Blue', '2b36a6', 'f6f2ec', 'e5ab30', '68cfff'],
  ['Rose Gold', 'eea481', '502d36', 'fff1d0', 'f98a8b'],
  ['Prism', '7131ef', '28ced0', 'f9ff4f', '6dfeed'],
  ['Signal Red', 'd31335', '22192b', 'fcf9f5', 'f03670'],
  ['Polar Night', '26314b', 'b7cded', '6b72ee', '8c83ff'],
  ['Lime Soda', 'c2fc39', '015e51', 'a8fcfc', '55ffc1'],
  ['Deep Sea', '034d79', '082339', 'dbeeb5', '05eaf0'],
  ['Ember', '492222', 'ed4e10', 'ffc958', 'ff5c13'],
  ['Moon Dust', 'c6bfbc', '343741', 'd9944b', 'b5bbff'],
  ['Grape Rush', '632cb8', 'f085ac', 'ffe8c2', 'ff9cf2'],
  ['Rally Sport', '216bca', 'e2f3ff', 'fa0e38', 'f5faff'],
  ['Taxi', 'ffcc06', '2d2834', 'e9e4f7', 'fff243'],
  ['Photon', 'f6f6f6', '452564', 'ee3474', 'e832ff'],
  ['Ghost', 'e0ebe7', 'a0b0b8', '202834', 'c0ffff'],
  ['Citrus', 'fa7c15', 'f4ffd7', '267e50', 'bcfe38'],
  ['Sandstorm', 'c58a57', '443933', 'fff0cf', 'ffab65'],
  ['Retro Wave', 'f532a5', '204ab1', 'ffdb34', '24dffc'],
  ['Firefly', '303e48', '1d302c', 'f6ff2c', 'd5ff30'],
  ['Seafoam', '8dfcd1', '16495b', 'ffc9d5', '86ffc0'],
  ['High Voltage', 'fbd400', '573edc', 'f9f8ff', '89acff'],
  ['Dragon', 'a71026', '2d1d27', 'f7aa27', 'ffb100'],
  ['Liquid Steel', '5a7089', 'e6eff3', 'ca3615', '70a9ff'],
  ['Bubblegum', 'ff7aac', 'f0dfe9', '9e44a9', 'fe3ed7'],
  ['Golden Hour', 'f0b41c', 'ad2750', 'ffedad', 'ff7547'],
  ['Night Racer', '1c1934', '693bbc', 'f42394', 'c462ff'],
  ['Blue Lagoon', '21afd4', '064e95', 'ffd285', '16ffff'],
  ['Lava Rock', '272327', '843423', 'ff5221', 'ff470a'],
  ['Cloud Nine', 'f4f4f4', '94d4ff', 'a93864', '4bdbff'],
  ['Supernova', 'ff263b', '3c3385', '5afcff', 'ff6b87'],
  ['Peppermint', '4bca89', 'f9fff9', 'de2340', '67ff7f'],
  ['Valkyrie', '6548a9', '382a46', 'ffcf87', 'e9d6ff'],
  ['Rainforest', '246444', '173436', 'e2da51', 'c2fc2d'],
  ['Sapphire', '054fd4', '162a64', '71fccc', '499bff'],
  ['Solar Wind', 'f55821', 'b13058', 'ffe3a5', 'fc9b72'],
  ['Afterglow', '65357e', 'ff534c', 'd8eb99', 'ffd53c'],
  ['Carbon Blade', '151925', '34302f', '6dffad', '28ffb5'],
  ['Candy Cane', 'faf5df', 'c2273d', '329573', 'ff6844'],
  ['Aurora', '10bdad', '36216b', 'd576ec', '5cffaa'],
  ['Hyper Pink', 'f02d83', '2b102e', 'ffbb1e', 'ff30de'],
  ['Nomad', 'b9a787', '59584f', '214b41', 'fcdf96'],
  ['Toxic', 'baec27', '311b5c', 'd468e4', '8ffe00'],
  ['Starlight', '51469c', 'dfd9fa', 'f8a54a', 'b478ff'],
  ['Phoenix', 'ffb318', 'c01932', 'fff8cb', 'ff6125'],
  ['Icebreaker', 'e3fbff', '203454', '00cdd2', 'ff7344'],
  ['Night Orchid', '211336', '593da2', 'ff88bb', 'de61ff'],
  ['Redline', 'c60321', '1c1b21', 'faf9ec', 'ff4100'],
  ['Deep Space', '101428', '323f56', 'ceb16f', '76faff'],
  ['Quicksilver', 'a8b7c8', '303645', 'f5edff', '52aaff'],
  ['Sundown', 'f65b4b', '45253d', 'ffb83e', 'ff2659'],
  ['Lime Wire', 'c6ff00', '0a3030', 'e8ffdf', '63ff37'],
  ['Royal Flush', '5427bc', '250932', 'ebbb59', 'fff894'],
  ['Glacier Bay', '377699', 'b2faf4', 'fff6ce', '0cf5ff'],
  ['Tokyo Signal', 'ff1866', '1d1d49', '52ffec', 'ff38af'],
  ['Violet Storm', '6c48ff', '292848', 'bdf8ff', 'b478ff'],
  ['Amber Dawn', 'fda800', '42200e', 'ffeab0', 'ffd431'],
  ['Desert Fox', 'c49b63', '493938', 'ff5b14', 'ffa942'],
  ['Blue Steel', '305484', '141a21', '8cabce', '379cff'],
  ['Mint Circuit', '82ffcb', '124749', 'fcfff1', '46ffe7'],
  ['Borealis', '101b3a', '203885', 'd6fcff', '15bdf5'],
  ['White Tiger', 'faf8f2', '262934', 'f4741a', 'facc58'],
  ['Copperhead', 'b55b26', '262737', '51d2cc', 'ff6221'],
  ['Black Cherry', '4b0025', '201927', 'fd6d81', 'ff033d'],
  ['Dragonfly', '0a7373', '132233', 'c7ff44', '57ffa4'],
  ['Abyss', '111827', '0f334d', '28a7ed', '2255ff'],
  ['Solar Crown', 'ffc430', 'fdf6e4', '572d14', 'fff81c'],
  ['Ultraviolet', '931bff', '171441', '32fcf7', 'ed38ff'],
  ['Inferno', 'f43310', '3d1117', 'f9be0d', 'ff512c'],
  ['Sea Glass', '4bd2cc', 'e8fff5', '1d6493', '53ceff'],
  ['Snow Leopard', 'eaefff', '61677b', '13192e', '66ffff'],
  ['Tangerine', 'ff7639', '21294e', 'e3e7fa', 'ff9045'],
  ['Racing Jade', '005f44', '012d35', 'ddbe76', 'a4ffb7'],
  ['Lunar Pearl', 'b2a6cc', '352f4b', 'ffdae5', 'dca0ff'],
  ['Pulsar GT', 'ffce14', '150f28', 'ff285c', '34faff'],
  // Signature liveries, one for each new body.
  ['Alpenglühen', 'ed3119', '151d32', 'ffdc81', '55e4ff'],
  ['Kometenschweif', 'ecf5ff', '2834bb', 'ff582a', '4ff9ff'],
  ['Benzinrot', '8f1037', 'fff3d0', 'efb056', 'ff5831'],
  ['Nordlicht RX', '1168ea', 'f4fbff', 'efff36', 'a0fffb'],
  ['Leuchtfeuer', 'ff9318', '0b2b36', '36ede8', 'f1ffc6'],
  ['Jadeblitz', '0bba81', '102437', 'd5ff54', '50ffb7'],
  ['Basalt', '445063', '1f2027', 'ff6a1d', 'ffb541'],
  ['Riviera', '73cdfa', '0a365d', 'ff6c22', 'fff0b7'],
  ['Zielgerade', 'f41837', 'fff4d8', '231a29', 'ffcc68'],
  ['Spektrum', '732aff', '151430', 'fb52ce', '47fff3'],
  ['Laserlimette', 'bdff08', '0b0924', 'f63bcf', 'a0ff1b'],
  ['Nachtschicht', '181b31', '433764', '38ffc4', '44ebff'],
  ['Pink Drift', 'ff168e', '3c0c54', 'ffd83d', 'ff6aef'],
  ['Korallenriff', 'ff5455', '005264', '78ffd7', 'faff99'],
  ['Neon Taxi', 'ffd10c', '0b1556', '0bf6fe', 'ff45cb'],
  ['Blauer Puls', '203dfa', '111633', '57f1ff', '4d89ff'],
  ['Elektrolyse', '13e6bc', '320781', 'fbfeff', '9b6dff'],
  ['Lichtbogen', 'efebff', '303157', 'e735ff', '8cf9ff'],
  ['Nachtflug', '141622', '391045', 'ff4f00', 'fa187a'],
  ['Plasmagift', '4a13af', '0d0e1d', 'd7ff00', '57ff4f'],
  ['Silberpfeil', 'c3cddb', '383c46', '00b8bd', '78fff5'],
  ['Bronzefalke', 'a8663c', '231e29', 'ffd892', 'ffa94a'],
  ['Roséquarz', 'e798b5', '402640', 'fff2e2', 'fc97d8'],
  ['Edelstahl', '859aa9', '182942', 'cdddeb', 'ff7628'],
  ['Kobaltkern', '194d83', 'afcce7', 'ffbc54', '9ad6ff'],
  ['Messing', 'bc9443', '173235', 'ffeac7', '9cfce3'],
  ['Obsidian', '171721', '3b374c', 'dca4ff', '9b54ff'],
  ['Titanweiß', 'f4f7f9', '505365', 'abffdc', '34edbb'],
  ['Kupferoxid', '248881', '15252b', 'f09e59', 'f8ac65'],
  ['Graphit', '383846', '14151a', 'd8ff54', 'd1ff4d'],
  ['Südkurve', '15815a', 'ffefd1', 'd53735', 'ffbe5a'],
  ['Waldrallye', '5a732f', '27351b', 'ffdc58', 'fff08b'],
  ['Kirscheis', 'e63948', 'fffbeb', '50abed', 'ff835e'],
  ['Küstenstraße', 'f5e7bb', '1b81b6', 'fc5f2b', '7de7ff'],
  ['Boxengasse', '101a24', 'e85719', 'ffefd8', 'ffe090'],
  ['Wüstengold', 'e0a05a', '522f24', 'ffefcb', 'fe7327'],
  ['Pflaume', '50265e', 'f6c5ad', 'f85e52', 'ed88ff'],
  ['Gletscherpass', '88e5f4', '22223e', 'f94664', 'd3ffff'],
  ['Schwarzwald', '06392b', '171d23', 'e9c991', '61fcbc'],
  ['Siegersekt', 'fff0bf', '4d213c', 'c88b40', 'ffdc62']
].map(([name, ...colors]) => ({ name, colors: colors.map((hex) => '#' + hex) }))

export { airframes }
const effects = [
  'Klarlack',
  'Aurora · animiert',
  'Meistergold',
  'Rennstreifen',
  'Zielflagge',
  'Neonpuls · animiert'
]
const wings = ['Serie', 'Delta', 'Vektor', 'Sichel']
const engines = ['Serie', 'Impuls', 'Turbine', 'Ionenring']
const range = (n, length, fallback = 0) => (Number.isInteger(n) && n >= 0 && n < length ? n : fallback)
export function readWorkshop(value) {
  const preset = range(value?.preset, liveries.length)
  return {
    enabled: value?.enabled === true,
    preset,
    pigment: range(value?.pigment, effects.length),
    colors: liveries[preset].colors.map((color, i) => {
      const custom = value?.colors?.[i]
      return typeof custom === 'string' && /^#[0-9a-f]{6}$/i.test(custom) ? custom.toLowerCase() : color
    }),
    airframe: range(value?.airframe, airframes.length),
    wing: range(value?.wing, wings.length),
    engine: range(value?.engine, engines.length),
    number: range(value?.number, 100, 7)
  }
}

// A profile stores a bounded, independent design for each unlocked model.
export function readCollection(profile, saved) {
  profile.favorites = airframes.flatMap((_, i) =>
    Array.isArray(saved.favorites) &&
    saved.favorites.slice(0, airframes.length).includes(i) &&
    !lock(profile.logbook, i)
      ? [i]
      : []
  )
  profile.designs = airframes.map((_, id) => {
    const value = Array.isArray(saved.designs) ? saved.designs[id] : null
    if (!value || value.airframe !== id || lock(profile.logbook, id)) return null
    const w = readWorkshop(value)
    if (w.pigment === 2 && profile.mastery[id].length < 5) w.pigment = 0
    return w
  })
  rememberDesign(profile)
}
export function rememberDesign(profile) {
  const w = profile.workshop
  if (w.enabled) profile.designs[w.airframe] = readWorkshop(w)
}
export function selectModel(profile, id, inherit = false) {
  if (!Number.isInteger(id) || !airframes[id] || lock(profile.logbook, id)) return false
  rememberDesign(profile)
  const w = profile.workshop
  const stored = profile.designs[id] ?? (w.airframe === id ? w : null)
  const preset = id >= firstCar ? 80 + id - firstCar : ([50, 54, 59, 66, 79][id] ?? (id * 7) % 80)
  const next = readWorkshop(
    stored || (inherit ? { ...w, airframe: id } : { airframe: id, preset, number: w.number })
  )
  next.enabled = true
  if (next.pigment === 2 && profile.mastery[id].length < 5) next.pigment = 0
  Object.assign(w, next)
  return true
}

// Keep the driver's selected livery exclusive. Mix in four other factory
// cars without touching any simulation parameters or the network roster.
export function dressRivals(game, setup) {
  if (
    !setup?.enabled ||
    setup.airframe < firstCar ||
    game.online ||
    game.rule !== 'classic' ||
    game.solo ||
    game.free ||
    game.pursuit ||
    game.chase ||
    game.flux ||
    game.apex
  )
    return
  for (const [index, pilot] of game.enemies.entries()) {
    if (index % 3 !== 1) continue
    const relative =
      (setup.airframe - firstCar + 1 + ((game.variant + Math.floor(index / 3)) % (cars.length - 1))) %
      cars.length
    const workshop = readWorkshop({
      enabled: true,
      preset: 80 + relative,
      airframe: firstCar + relative,
      number: 21 + index
    })
    pilot.airframe = workshop.airframe
    pilot.look = encodeLook({ workshop })
  }
}
const digits = (n) => String(n).padStart(2, '0')
const options = (names) => names.map((name, i) => `<option value="${i}">${name}</option>`).join('')
export function mountWorkshop(profile, onChange, isCurrent = true, onClose) {
  const garage = document.querySelector('#garage')
  const setup = (profile.workshop ??= readWorkshop())
  const button = document.createElement('button')
  button.id = 'tune'
  button.type = 'button'
  button.textContent = 'Werkstatt'
  button.title = '120 Lacke, Effekte und Anbauteile'
  garage.querySelector('.pitActions').prepend(button)
  const caption = garage.querySelector('p')
  const heading = garage.querySelector('h2')
  const originalHeading = heading.textContent
  const originalCaption = caption.textContent
  const current = garage.querySelector('.swatches [aria-pressed="true"]')
  function updateLabel() {
    if (!isCurrent) return
    const active = setup.enabled
    const custom = setup.colors.some((color, i) => color !== liveries[setup.preset].colors[i])
    const name = custom ? 'Eigenes Design' : liveries[setup.preset].name
    heading.textContent = active ? 'Lack · ' + name : originalHeading
    caption.textContent = active ? 'Werkstatt aktiv · Änderungen werden gespeichert' : originalCaption
    current?.setAttribute('aria-pressed', String(!active))
    const tick = current?.querySelector('svg')
    if (tick) tick.style.display = active ? 'none' : ''
  }
  updateLabel()
  button.onclick = () => {
    if (!isCurrent) {
      onClose()
      garage.querySelector('#tune').click()
      return
    }
    const initial = readWorkshop(setup)
    const designs = profile.designs.slice()
    const editor = document.createElement('div')
    editor.id = 'workshop'
    editor.innerHTML = `
      <div class="collection"><small>Werkstatt · <span id="workStatus"></span></small>
      <button id="carPack" type="button">10 neue Autos</button></div>
      <div class="presetBar">
       <button aria-label="Vorheriges Modell" data-model="-1">‹</button>
       <select name="airframe" aria-label="Modell"><optgroup label="Gleiter">${options(airframes.slice(0, firstCar))}</optgroup><optgroup label="Neue Autos">${airframes
         .slice(firstCar)
         .map((name, i) => `<option value="${firstCar + i}">${name}</option>`)
         .join('')}</optgroup></select>
       <button aria-label="Nächstes Modell" data-model="1">›</button>
      </div>
      <div class="presetBar">
       <button aria-label="Vorheriges Design" data-skip="-1">‹</button>
       <select name="preset" aria-label="Design">${options(liveries.map(({ name }, i) => digits(i + 1) + ' · ' + name))}</select>
       <button aria-label="Nächstes Design" data-skip="1">›</button>
      </div>
      <div class="paintSets" aria-label="Neue Lackierungen">${['Werksfarben', 'Neon', 'Metall', 'Retro'].map((name, i) => `<button type="button" data-set="${i}">${name}</button>`).join('')}</div>
      <div class="paintChips" role="group" aria-label="Farbvorschau"></div>
      <div class="channels">${['Rumpf', 'Flächen', 'Akzente', 'Antrieb']
        .map(
          (label, i) => `
      <label><input type="color" data-channel="${i}">${label}</label>`
        )
        .join('')}</div>
      <label class="airframe">Lackeffekt<select name="pigment">${options(effects)}</select></label>
      <small id="podiumCount"></small>
      <div class="parts">
       <label>Flügel<select name="wing">${options(wings)}</select></label>
       <label>Düsen<select name="engine">${options(engines)}</select></label>
       <label>Nummer<select name="number">${options(Array.from({ length: 100 }, (_, i) => digits(i)))}</select></label>
      </div>
      <div class="designTools"><button id="stock"></button><button id="restoreSetup">Zurücksetzen</button></div>
      <button id="done" class="strip primary">Zum Hangar</button>
    `
    garage.append(editor)
    garage.scrollTop = 0
    const query = (s) => editor.querySelector(s)
    const field = (name) => query('[name=' + name + ']')
    for (const i of [15, 16]) {
      const gate = lock(profile.logbook || logbook(), i)
      if (gate) {
        const opt = field('airframe').options[i]
        opt.disabled = true
        opt.textContent += ' · ' + gate
      }
    }
    const channelInputs = [...editor.querySelectorAll('input')]
    let paintSet
    function showSet(index) {
      if (index === paintSet) return
      paintSet = index
      editor
        .querySelectorAll('[data-set]')
        .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.set === index)))
      query('.paintChips').innerHTML = liveries
        .slice(80 + index * 10, 90 + index * 10)
        .map(
          ({ colors: [a, b, c], name }, i) =>
            `<button type="button" data-paint="${80 + index * 10 + i}" aria-label="${name}" title="${name}" style="--chip:linear-gradient(120deg,${a} 46%,${c} 47% 60%,${b} 61%)"></button>`
        )
        .join('')
      for (const chip of editor.querySelectorAll('[data-paint]'))
        chip.onclick = () => setPreset(Number(chip.dataset.paint))
      updateChips()
    }
    function updateChips() {
      const standard = setup.colors.every((c, i) => c === liveries[setup.preset].colors[i])
      for (const b of editor.querySelectorAll('[data-paint]'))
        b.setAttribute('aria-pressed', String(standard && +b.dataset.paint === setup.preset))
    }
    function refresh() {
      updateChips()
      query('#carPack').textContent = setup.airframe >= firstCar ? 'Werkslack wählen' : '10 neue Autos'

      const score = profile.mastery[setup.airframe].length
      field('pigment').options[2].disabled = score < 5
      if (score < 5 && setup.pigment === 2) setup.pigment = 0
      query('#podiumCount').textContent =
        score < 5
          ? 'Meistergold · Podium auf ' + score + '/5 verschiedenen Strecken'
          : 'Meistergold · ' + score + ' Podiumsstrecken'
      for (const id of ['pigment', 'preset', 'airframe', 'wing', 'engine', 'number'])
        field(id).value = setup[id]
      channelInputs.forEach((input, i) => (input.value = setup.colors[i]))
      query('#workStatus').textContent = setup.enabled ? 'Aktiv' : 'Serie aktiv'
      query('#stock').textContent = setup.enabled ? 'Serienmodell anzeigen' : 'Design aktivieren'
      updateLabel()
    }
    function switchTo(id) {
      if (!selectModel(profile, id, true)) return
      showSet(Math.max(0, Math.floor((setup.preset - 80) / 10)))
      apply()
    }
    function apply(enabled = true) {
      if (!enabled) rememberDesign(profile)
      setup.enabled = enabled
      refresh()
      if (onChange() === false) query('#workStatus').textContent = 'Nur für diese Sitzung'
    }
    function setPreset(id) {
      setup.preset = (id + liveries.length) % liveries.length
      setup.colors = [...liveries[setup.preset].colors]
      if (setup.preset >= 80) showSet(Math.floor((setup.preset - 80) / 10))
      apply()
    }
    showSet(Math.max(0, Math.floor((setup.preset - 80) / 10)))
    for (const b of editor.querySelectorAll('[data-set]')) b.onclick = () => showSet(+b.dataset.set)
    query('#carPack').onclick = () => {
      if (setup.airframe < firstCar) {
        switchTo(firstCar)
      } else setPreset(80 + setup.airframe - firstCar)
    }
    for (const b of editor.querySelectorAll('[data-model]'))
      b.onclick = () => {
        let next = setup.airframe
        do {
          next = (next + Number(b.dataset.model) + airframes.length) % airframes.length
        } while (field('airframe').options[next].disabled)
        switchTo(next)
      }
    for (const skip of editor.querySelectorAll('[data-skip]')) {
      skip.onclick = () => setPreset(setup.preset + Number(skip.dataset.skip))
    }
    field('preset').onchange = () => setPreset(Number(field('preset').value))
    field('airframe').onchange = () => switchTo(Number(field('airframe').value))
    for (const key of ['pigment', 'wing', 'engine', 'number']) {
      field(key).onchange = () => {
        setup[key] = Number(field(key).value)
        apply()
      }
    }
    channelInputs.forEach((input, i) => {
      input.oninput = () => {
        setup.colors[i] = input.value
        apply()
      }
    })
    query('#restoreSetup').title = 'Änderungen seit Öffnen der Werkstatt zurücknehmen'
    query('#restoreSetup').onclick = () => {
      Object.assign(setup, readWorkshop(initial))
      profile.designs = designs.slice()
      showSet(Math.max(0, Math.floor((setup.preset - 80) / 10)))
      refresh()
      if (onChange() === false) query('#workStatus').textContent = 'Nur für diese Sitzung'
    }
    query('#stock').onclick = () => apply(!setup.enabled)
    query('#done').onclick = () => {
      editor.remove()
      garage.scrollTop = 0
      onClose?.()
      garage.querySelector('#tune')?.focus({ preventScroll: true })
    }
    refresh()
    field('preset').focus({ preventScroll: true })
  }
}
