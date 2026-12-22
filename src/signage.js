import * as THREE from 'three'

// All decals are geometry. The fairings, graphics, and lights of a sector
// therefore share one draw call and stay crisp close to the camera.
const ink = 0x171924,
  metal = 0x393947,
  edge = 0x81818b,
  ivory = 0xfff7dc
const liveries = [
  { paint: 0xff3819, shadow: 0xc71916, accent: 0xffab3e, lamp: 0x8df9ff },
  { paint: 0xff2964, shadow: 0xb21753, accent: 0xff8f46, lamp: 0x77faff },
  { paint: 0xfb3217, shadow: 0xb81a1a, accent: 0xffbf23, lamp: 0x93f7ff },
  { paint: 0x742cf4, shadow: 0x341a89, accent: 0xff398a, lamp: 0x24ffff }
]

function panel(x, y, w, h, r = 0) {
  const l = x + w,
    t = y + h
  return r
    ? [
        [x + r, y],
        [l - r, y],
        [l, y + r],
        [l, t - r],
        [l - r, t],
        [x + r, t],
        [x, t - r],
        [x, y + r]
      ]
    : [
        [x, y],
        [l, y],
        [l, t],
        [x, t]
      ]
}

function frame(batch, course, s, side = 0, turn = 0) {
  const { x, y, dx, z = -s, pitch = Math.atan(course(s).dy) } = course(s)
  const angle = side ? Math.atan(dx) + side * turn : 0
  const cs = Math.cos(angle),
    sn = Math.sin(angle)
  // The finish line runs across constant s. Shear the gantry thickness
  // along the road to keep its feet outside the rails through bends.
  const depthX = side ? -sn : -dx
  const color = new THREE.Color()

  // Local u faces outwards on either side of the road. Local w faces the pilot.
  function vertex(u, v, w) {
    const a = (side || 1) * u
    const depth = sn * a + cs * w
    batch.positions.push(
      x + side * 11.66 + cs * a + depthX * w,
      y + v * Math.cos(pitch) - depth * Math.sin(pitch),
      z + v * Math.sin(pitch) + depth * Math.cos(pitch)
    )
    batch.colors.push(color.r, color.g, color.b)
  }

  function face(points, z, tint, value = 1) {
    color.setHex(tint).multiplyScalar(value)
    const first = batch.positions.length / 3
    for (const [u, v] of points) vertex(u, v, z)
    for (let i = 2; i < points.length; i++) batch.indices.push(first, first + i - 1, first + i)
  }

  // Extruded convex panels. Bake a sky-facing rim light into their edges.
  function solid(points, z, depth, tint) {
    face(points, z, tint)
    face(points, z - depth, tint, 0.45)
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i],
        [c, d] = points[(i + 1) % points.length]
      const n = batch.positions.length / 3
      const sky = (a - c) / Math.hypot(a - c, b - d)
      color.setHex(tint).multiplyScalar(0.56 + 0.65 * Math.max(0, sky) + 0.32 * Math.min(0, sky))
      vertex(a, b, z)
      vertex(c, d, z)
      vertex(c, d, z - depth)
      vertex(a, b, z - depth)
      batch.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
  }
  return { face, solid }
}

function pennant({ face, solid }, team) {
  solid(panel(-0.28, -2.6, 0.89, 4.35, 0.18), 0.31, 0.72, metal)
  solid(panel(-0.12, 1.36, 0.28, 9.68), 0.08, 0.29, ink)
  face(panel(-0.22, 1.03, 0.76, 0.23), 0.34, team.lamp)
  face(panel(-0.22, 0.22, 0.76, 0.73), 0.34, ink)
  face(panel(0.23, 1.42, 0.19, 0.12), 0.34, edge)
  // Stretched sail and its reinforced trailing edge.
  solid(
    [
      [0.07, 2],
      [2.04, 3.32],
      [2.66, 11.05],
      [2.43, 11.45],
      [0.07, 10.98]
    ],
    0.12,
    0.13,
    team.paint
  )
  face(
    [
      [0.07, 2],
      [2.04, 3.32],
      [2.21, 5.49],
      [0.07, 4.1]
    ],
    0.15,
    team.shadow
  )
  face(
    [
      [0.07, 2],
      [2.04, 3.32],
      [2.1, 4.09],
      [0.07, 2.78]
    ],
    0.18,
    ink
  )
  face(
    [
      [0.07, 10.8],
      [2.58, 11.2],
      [2.43, 11.45],
      [0.07, 10.98]
    ],
    0.15,
    team.accent
  )
  face(
    [
      [0.07, 2],
      [0.19, 2.08],
      [0.19, 11.01],
      [0.07, 10.98]
    ],
    0.2,
    team.shadow
  )
  face(
    [
      [2.04, 3.32],
      [2.66, 11.05],
      [2.46, 11.18],
      [1.92, 3.23]
    ],
    0.19,
    team.paint,
    0.73
  )
  // Sunburst with a cut horizon.
  const sun = []
  for (let i = 0; i <= 16; i++) {
    const a = (i * Math.PI) / 16
    sun.push([1.33 + 0.94 * Math.cos(a), 9.04 + 0.94 * Math.sin(a)])
  }
  face(sun, 0.18, ivory)
  face(
    [
      [0.48, 8.68],
      [2.18, 8.68],
      [2.25, 8.9],
      [0.41, 8.9]
    ],
    0.18,
    ivory
  )
  face(
    [
      [0.74, 8.36],
      [1.92, 8.36],
      [2.1, 8.52],
      [0.56, 8.52]
    ],
    0.18,
    ivory
  )
  for (let i = 0; i < 3; i++) {
    const y = 4.15 + i * 0.98,
      d = 1.88 + i * 0.065
    face(
      [
        [0.44, y],
        [d, y + 0.95],
        [d + 0.045, y + 1.55],
        [0.44, y + 0.6]
      ],
      0.19,
      ivory
    )
  }
}

function floodlight({ face, solid }, team) {
  solid(panel(-0.35, -3, 1.85, 5.2, 0.32), 0.65, 1.5, ink)
  solid(
    [
      [-0.03, 1],
      [1.37, 1],
      [1, 8.32],
      [0.19, 8.32]
    ],
    0.35,
    0.86,
    metal
  )
  face(
    [
      [0.2, 2],
      [0.58, 2],
      [0.56, 8.1],
      [0.37, 8.1]
    ],
    0.4,
    ink
  )
  face(panel(0.65, 3.5, 0.14, 3.38), 0.4, team.lamp)
  solid(
    [
      [-0.12, 2.6],
      [1.47, 3.66],
      [1.44, 4.13],
      [-0.12, 3.07]
    ],
    0.52,
    1.12,
    team.paint
  )
  solid(
    [
      [-1.98, 9.17],
      [0.16, 7.07],
      [1.04, 7.07],
      [1.04, 8.25],
      [-0.88, 10.05]
    ],
    0.41,
    0.99,
    ink
  )
  solid(panel(-3.05, 9.11, 3.75, 1.39, 0.34), 0.62, 1.43, metal)
  solid(panel(-3.18, 9.21, 3.42, 0.99, 0.18), 0.72, 1.55, ink)
  for (let i = 0; i < 4; i++) {
    const x = -2.98 + i * 0.77
    face(panel(x, 9.33, 0.65, 0.75, 0.08), 0.76, team.lamp)
    face(panel(x, 9.48, 0.65, 0.45), 0.79, 0xffffff)
  }
  face(panel(-2.65, 10.28, 2.45, 0.14), 0.66, team.paint)
  solid(panel(0.1, 10.4, 0.31, 0.39), 0.21, 0.42, team.paint)
}

function board({ face, solid }, tint) {
  solid(panel(1.61, -3.2, 0.7, 5), 0.06, 0.69, metal)
  solid(panel(-0.08, 1.25, 4.08, 2.56, 0.28), 0.21, 0.57, metal)
  face(panel(0.01, 1.35, 3.89, 2.36, 0.19), 0.26, ink)
  face(panel(0.18, 1.19, 1.19, 0.11), 0.25, tint)
  face(panel(2.55, 1.19, 1.19, 0.11), 0.25, tint)
}

function chevrons(sign) {
  const yellow = 0xffca23
  board(sign, yellow)
  for (let i = 0; i < 2; i++) {
    const a = i * 1.72 + 0.24
    sign.face(
      [
        [a, 2.53],
        [a + 0.87, 1.53],
        [a + 1.72, 1.53],
        [a + 0.85, 2.53]
      ],
      0.31,
      yellow
    )
    sign.face(
      [
        [a, 2.53],
        [a + 0.85, 2.53],
        [a + 1.72, 3.53],
        [a + 0.87, 3.53]
      ],
      0.31,
      yellow
    )
  }
}

// Seven-segment distance displays and their unit glyphs.
const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
const segments = {
  a: [0, 1.44, 0.8, 0.16],
  b: [0.64, 0.8, 0.16, 0.8],
  c: [0.64, 0, 0.16, 0.8],
  d: [0, 0, 0.8, 0.16],
  e: [0, 0, 0.16, 0.8],
  f: [0, 0.8, 0.16, 0.8],
  g: [0, 0.72, 0.8, 0.16]
}
function distance(sign, number, km, team) {
  board(sign, team.paint)
  const label = String(number) + (km ? 'KM' : 'M')
  for (let i = 0; i < label.length; i++) {
    const char = label[i],
      small = char === 'M' || char === 'K'
    const x = (3.88 - label.length * 0.94) / 2 + 0.08 + i * 0.94
    const glyph = (p) =>
      sign.face(
        p.map(([u, v]) => [x + u + v * 0.055, 1.73 + v * (small ? 0.75 : 1)]),
        0.32,
        small ? team.accent : ivory
      )
    if (char === '1') {
      glyph(panel(0.36, 0, 0.18, 1.6))
      glyph(panel(0.12, 0, 0.65, 0.16))
      glyph([
        [0.08, 1.19],
        [0.36, 1.37],
        [0.36, 1.6],
        [0.08, 1.41]
      ])
    } else if (char === 'M') {
      glyph(panel(0, 0, 0.16, 1.6))
      glyph(panel(0.64, 0, 0.16, 1.6))
      glyph([
        [0, 1.6],
        [0.16, 1.6],
        [0.4, 1.03],
        [0.4, 0.58]
      ])
      glyph([
        [0.8, 1.6],
        [0.64, 1.6],
        [0.4, 1.03],
        [0.4, 0.58]
      ])
    } else if (char === 'K') {
      glyph(panel(0, 0, 0.17, 1.6))
      glyph([
        [0.1, 0.6],
        [0.79, 1.6],
        [0.55, 1.6],
        [0.1, 0.95]
      ])
      glyph([
        [0.13, 0.69],
        [0.57, 0],
        [0.81, 0],
        [0.27, 0.85]
      ])
    } else {
      for (const seg of digits[char]) glyph(panel(...segments[seg]))
    }
  }
}

function finish({ face, solid }, team) {
  solid(panel(-14.8, 7.9, 29.6, 4.25, 0.82), 1.12, 2.42, ink)
  solid(panel(-13.57, 11.82, 27.14, 0.59, 0.26), 0.71, 1.48, team.paint)
  face(panel(-11.1, 8.02, 22.2, 0.17), 1.17, team.lamp)
  for (const side of [-1, 1]) {
    const mirror = (p) => p.map(([x, y]) => [x * side, y])
    solid(mirror(panel(11.91, -4, 3.31, 8.4, 0.73)), 1.42, 3.11, ink)
    face(mirror(panel(13.52, 1.14, 1.22, 0.29)), 1.48, team.lamp)
    for (let i = 0; i < 3; i++) face(mirror(panel(13.52, 2 + i * 0.38, 1.22, 0.21)), 1.48, metal)
    solid(
      mirror([
        [12.3, 2],
        [14.82, 2],
        [15.73, 9.88],
        [13.51, 11.97],
        [12.3, 8.02]
      ]),
      1.36,
      2.82,
      ivory
    )
    solid(
      mirror([
        [11.9, 1.67],
        [13.22, 2.64],
        [13.22, 8.69],
        [11.9, 7.33]
      ]),
      1.5,
      3.05,
      team.paint
    )
    solid(
      mirror([
        [11.69, 2.96],
        [12.32, 3.42],
        [12.32, 7.95],
        [11.69, 7.13]
      ]),
      1.63,
      3.3,
      ink
    )
    face(mirror(panel(11.81, 3.48, 0.21, 3.53)), 1.71, team.lamp)
    solid(
      mirror([
        [10.53, 8.27],
        [14.89, 8.27],
        [15.68, 9.05],
        [15.68, 11.21],
        [14.64, 12.25],
        [12.67, 12.25]
      ]),
      1.74,
      3.56,
      team.paint
    )
    for (let i = 0; i < 3; i++) {
      const x = 11.66 + i * 0.99
      face(
        mirror([
          [x, 8.94],
          [x + 0.61, 8.94],
          [x + 1.91, 11.49],
          [x + 1.3, 11.49]
        ]),
        1.79,
        ivory
      )
    }
    for (let row = 0; row < 4; row++) {
      for (let col = row % 2; col < 8; col += 2) {
        face(mirror(panel(4.62 + col * 0.78, 8.49 + row * 0.78, 0.78, 0.78)), 1.18, ivory)
      }
    }
  }
  solid(panel(-4.85, 7.94, 9.7, 4.46, 0.61), 1.44, 2.96, metal)
  face(panel(-4.71, 8.08, 9.42, 4.18, 0.5), 1.48, ink)
  // Slanted, geometric ZIEL wordmark.
  const letter = (p) =>
    face(
      p.map(([x, y]) => [x - 4.02 + y * 0.16, y + 8.87]),
      1.53,
      ivory
    )
  letter(panel(0, 2, 2.26, 0.57))
  letter([
    [0, 0.56],
    [0.87, 0.56],
    [2.26, 2],
    [1.39, 2]
  ])
  letter(panel(0, 0, 2.26, 0.57))
  letter(panel(2.61, 0, 0.64, 2.57))
  letter(panel(3.63, 0, 0.64, 2.57))
  for (const y of [0, 1, 2]) letter(panel(4.26, y, y === 1 ? 1.14 : 1.45, 0.57))
  letter(panel(6.03, 0, 0.64, 2.57))
  letter(panel(6.66, 0, 1.29, 0.57))
}

function finishLine(batch, course, length) {
  const col = new THREE.Color()
  const size = 21.6 / 36
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 36; i++) {
      const n = batch.positions.length / 3
      col.setHex((row + i) % 2 ? ink : ivory)
      for (const j of [row, row + 1]) {
        const s = length + (j - 2) * size,
          { x, y, z = -s } = course(s)
        for (const k of [i, i + 1]) {
          batch.positions.push(x + (k - 18) * size, y + 0.05, z)
          batch.colors.push(col.r, col.g, col.b)
        }
      }
      batch.indices.push(n, n + 1, n + 2, n + 1, n + 2, n + 3)
    }
  }
}

export function createSignage(scene, course, variant, length) {
  const team = liveries[variant]
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false
  })
  const span = 144,
    sectors = new Map(),
    occupied = { 1: [], '-1': [] }
  function batch(s) {
    const key = Math.floor(s / span)
    if (!sectors.has(key)) sectors.set(key, { positions: [], colors: [], indices: [] })
    return sectors.get(key)
  }
  function place(s, side, turn) {
    occupied[side].push(s)
    return frame(batch(s), course, s, side, turn)
  }
  const clear = (s, side, gap) => !course(s).stunt && occupied[side].every((t) => Math.abs(t - s) > gap)

  for (const side of [-1, 1]) {
    for (const s of [18, 34, 53, length - 62, length - 44, length - 26, length - 11]) {
      pennant(place(s, side, 0.39), team)
    }
  }
  for (let s = 1000; s < length - 530; s += 1000) distance(place(s, 1, 0.35), s / 1000, true, team)
  for (const m of [500, 250, 100]) distance(place(length - m, 1, 0.35), m, false, team)

  // Only sign pronounced bends, on their outer radius.
  const bend = (s) => course(s + 42).dx - course(s - 42).dx
  for (let s = 95; s < length - 110; s += 5) {
    const delta = bend(s),
      magnitude = Math.abs(delta)
    if (magnitude < 0.23 || magnitude <= Math.abs(bend(s - 5)) || magnitude < Math.abs(bend(s + 5)))
      continue
    const side = -Math.sign(delta)
    for (const t of [s - 28, s - 10, s + 8]) if (clear(t, side, 11)) chevrons(place(t, side, 0.53))
    s += 75
  }
  for (let s = 85, i = 0; s < length - 84; s += 86, i++) {
    const side = i % 2 ? 1 : -1
    if (clear(s, side, 18)) floodlight(place(s, side, 0.22), team)
    if (i % 4 === 2 && clear(s, -side, 18)) floodlight(place(s, -side, 0.22), team)
    if (i % 6 === 5) {
      for (const t of [s + 28, s + 47, s + 66]) {
        for (const a of [-1, 1]) if (clear(t, a, 14)) pennant(place(t, a, 0.39), team)
      }
    }
  }
  finish(frame(batch(length), course, length), team)
  finishLine(batch(length), course, length)

  const meshes = []
  for (const [id, data] of sectors) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3))
    geometry.setIndex(data.indices)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.layers.enable(1)
    mesh.name = 'Track signage ' + id
    meshes.push({ mesh, start: id * span })
    scene.add(mesh)
  }
  sectors.clear()
  function update(s) {
    for (const { mesh, start } of meshes) mesh.visible = start < s + 510 && start + span > s - 45
  }
  update(0)
  return {
    update,
    dispose() {
      for (const { mesh } of meshes) {
        scene.remove(mesh)
        mesh.geometry.dispose()
      }
      material.dispose()
    }
  }
}
