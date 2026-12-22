// Pause-only orbital camera. Coordinates are in the track's tangent frame,
// so yaw and elevation stay intuitive even on the ceiling of a loop.
const looks = [
  ['Original', 'none'],
  ['Chrome', 'saturate(1.3) contrast(1.17) brightness(1.05)'],
  ['Noir', 'grayscale(1) contrast(1.22) brightness(1.16)'],
  ['Amber', 'sepia(.48) saturate(1.55) contrast(1.08)'],
  ['Polar', 'hue-rotate(32deg) contrast(1.12) saturate(1.28)']
]
const limit = (x, min, max) => Math.max(min, Math.min(max, x))
const rad = Math.PI / 180

export function photoMode(game, onClose) {
  if (game.online || game.photo) return
  const display = document.querySelector('#game')
  const previous = display.style.filter
  const root = document.createElement('div')
  root.id = 'photo'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'Fotomodus')
  const makeRange = (name, label, min, max, value) =>
    `<label>${label}<input aria-label="${label}" type="range" name="${name}" min="${min}" max="${max}" value="${value}"></label>`
  root.innerHTML = `
  <div id="lens" aria-label="Zum Drehen ziehen"></div>
  <header><strong>Fotomodus</strong><button id="gridPhoto" aria-pressed="false">Raster</button><button id="closePhoto">Zurück</button></header>
  <div id="photoMessage" role="status">Zum Drehen ziehen</div>
  <div class="photoShelf">
  <div class="looks">${looks.map(([label], i) => '<button data-look="' + i + '" aria-pressed="' + (i === 0) + '">' + label + '</button>').join('')}</div>
  <div class="adjust">${makeRange('yaw', 'Winkel', -180, 180, 32)}${makeRange('elevation', 'Höhe', 5, 82, 17)}${makeRange('zoom', 'Zoom', 45, 180, 100)}${makeRange('roll', 'Neigung', -40, 40, 0)}</div>
  <div class="expose"><button id="resetPhoto">Standard</button><button id="savePhoto" class="primary">Foto speichern</button></div>
  </div>`
  document.body.append(root)
  const get = (s) => root.querySelector(s)
  const lens = get('#lens')
  const grid = get('#gridPhoto')
  const save = get('#savePhoto')
  const info = get('#photoMessage')
  const yaw = get('[name=yaw]'),
    elevation = get('[name=elevation]'),
    zoom = get('[name=zoom]'),
    roll = get('[name=roll]')
  let look = 0,
    pointer = null,
    queued = false,
    alive = true
  let timeout
  function say(message) {
    clearTimeout(timeout)
    info.textContent = message
    timeout = setTimeout(() => {
      info.textContent = ''
    }, 2400)
  }
  say(info.textContent)
  function select(i) {
    look = i
    display.style.filter = looks[i][1]
    for (const b of root.querySelectorAll('[data-look]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.look) === look))
  }
  for (const b of root.querySelectorAll('[data-look]')) b.onclick = () => select(Number(b.dataset.look))
  grid.onclick = () => grid.setAttribute('aria-pressed', String(lens.classList.toggle('grid')))
  get('#resetPhoto').onclick = () => {
    for (const input of root.querySelectorAll('input')) input.value = input.defaultValue
    select(0)
  }
  lens.onpointerdown = (e) => {
    if (pointer || e.button !== 0) return
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      a: yaw.valueAsNumber,
      b: elevation.valueAsNumber
    }
    lens.setPointerCapture(e.pointerId)
  }
  lens.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId) return
    const angle = pointer.a - ((e.clientX - pointer.x) * 280) / root.clientWidth
    yaw.value = ((angle + 540) % 360) - 180
    elevation.value = limit(pointer.b + ((e.clientY - pointer.y) * 100) / root.clientHeight, 5, 82)
  }
  lens.onlostpointercapture = (e) => {
    if (e.pointerId === pointer?.id) pointer = null
  }
  lens.onwheel = (e) => {
    e.preventDefault()
    zoom.value = limit(zoom.valueAsNumber - 0.12 * e.deltaY, 45, 180)
  }
  function close() {
    if (!alive) return
    alive = false
    clearTimeout(timeout)
    display.style.filter = previous
    delete game.photo
    root.remove()
    onClose()
  }
  get('#closePhoto').onclick = close
  save.onclick = () => {
    queued = true
    save.disabled = true
    say('Aufnahme …')
  }
  function compose(camera, { x, y, z, flightPitch, turn }) {
    const a = yaw.valueAsNumber * rad - turn,
      b = elevation.valueAsNumber * rad
    const upY = Math.cos(flightPitch),
      upZ = Math.sin(flightPitch)
    // Fit the larger chassis in portrait without backing through the rail.
    const distance = game.chassis ? 10 : 8.9
    const d = distance * Math.cos(b)
    const h = distance * Math.sin(b)
    const depth = d * Math.cos(a)
    const height = 1.12
    camera.fov = (2 * Math.atan(0.42 / Math.min(1, camera.aspect) / (0.01 * zoom.valueAsNumber))) / rad
    camera.position.set(
      x + d * Math.sin(a),
      y + upY * (height + h) - upZ * depth,
      z + upZ * (height + h) + upY * depth
    )
    camera.up.set(0, upY, upZ)
    camera.lookAt(x, y + upY * height, z + upZ * height)
    camera.rotateZ(roll.valueAsNumber * rad)
    camera.up.set(0, 1, 0)
  }
  function fail() {
    if (!alive) return
    save.disabled = false
    say('Bild konnte nicht gespeichert werden.')
  }
  function capture(canvas) {
    // Read before WebGL discards the back buffer. Do not preserve a full
    // second framebuffer in the regular gameplay loop.
    if (!queued) return
    queued = false
    try {
      const picture = document.createElement('canvas')
      picture.width = canvas.width
      picture.height = canvas.height
      const ctx = picture.getContext('2d')
      const original = look !== 0 && !('filter' in ctx)
      ctx.filter = looks[look][1]
      ctx.drawImage(canvas, 0, 0)
      picture.toBlob((blob) => {
        if (!blob) return fail()
        const file = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = file
        a.download =
          'Solar-Rush-' + game.track.name.replace(/[^a-z0-9-]+/gi, '-') + '-' + Date.now() + '.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(file), 30000)
        if (!alive) return
        save.disabled = false
        say(
          original
            ? 'Dieses Gerät exportiert ohne Filter.'
            : 'PNG · ' + picture.width + ' × ' + picture.height
        )
      }, 'image/png')
    } catch {
      fail()
    }
  }
  game.photo = { close, compose, capture }
  save.focus({ preventScroll: true })
}
