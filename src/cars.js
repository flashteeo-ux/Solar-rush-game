import { firstCar } from './airframes.js'

// Axle and cabin dimensions in the same local space as the hover engines.
// Nose, half-track, bonnet height, front axle, rear axle, tyre, windscreen,
// roof start, roof end, roof height, cabin width, tail wing height, nose taper.
const chassis = [
  [3.85, 1.84, 0.39, -2.36, 1.81, 0.68, -1.92, -0.64, 0.23, 1.25, 1.21, 1.22, 0.72],
  [4.43, 1.56, 0.21, -2.81, 1.67, 0.6, -2.31, -0.85, -0.24, 1.13, 0.83, 0.84, 0.31],
  [4.12, 1.93, 0.61, -2.58, 1.76, 0.73, -1.29, -0.36, 0.55, 1.42, 1.38, 0, 0.94],
  [3.23, 1.78, 0.62, -2.01, 1.78, 0.72, -1.99, -1.14, 0.72, 1.65, 1.35, 1.48, 0.89],
  [4.41, 2.05, 0.24, -2.82, 1.85, 0.69, -2.54, -1.23, -0.64, 1.2, 0.75, 1.52, 0.48],
  [3.58, 1.74, 0.36, -2.25, 1.73, 0.63, -1.88, -0.85, -0.55, 1.03, 1.18, 0, 0.64],
  [3.79, 1.95, 0.82, -2.36, 1.72, 0.87, -2.26, -1.31, 0.16, 1.86, 1.4, 0, 0.94],
  [4.14, 1.64, 0.5, -2.61, 1.79, 0.64, -1.25, -0.22, 0.44, 1.31, 1.14, 0.77, 0.79],
  [4.74, 1.94, 0.16, -2.53, 1.69, 0.72, -1.63, -0.85, -0.31, 1.02, 0.59, 1.63, 0.21],
  [4.03, 2.06, 0.33, -2.57, 1.76, 0.71, -2.53, -1.17, -0.33, 1.08, 1.02, 1.16, 0.54]
]
const cache = new Map()
// Build one half. Both renderers mirror these triangles about x=0. Omit
// small vents, spokes and trim in the two-draw performance renderer.
export function carPanels(id, lite = false) {
  const key = id * 2 + Number(lite)
  if (cache.has(key)) return cache.get(key)
  const k = id - firstCar
  const [length, w, h, front, rear, r, wind, roof, back, top, cabin, spoiler, taper] = chassis[k]
  const panels = []
  const tri = (mat, a, b, c) => panels.push([mat, a, b, c])
  function quad(mat, a, b, c, d) {
    tri(mat, a, b, c)
    tri(mat, a, c, d)
  }
  const paint = 'Vermilion',
    secondary = 'Porcelain',
    trim = 'Amber',
    black = 'Carbon',
    glass = 'Canopy',
    metal = 'Titanium',
    lamp = 'Plasma'
  function loft(rings, materials, cap) {
    let prev
    for (const ring of rings) {
      if (prev)
        for (let j = 1; j < ring.length; j++)
          quad(materials[j - 1], prev[j - 1], ring[j - 1], ring[j], prev[j])
      prev = ring
    }
    const a = rings[0],
      b = rings.at(-1)
    for (let j = 1; j < a.length - 1; j++) {
      tri(cap, a[0], a[j], a[j + 1])
      tri(cap, b[0], b[j + 1], b[j])
    }
  }
  function block(mat, x0, x1, y0, y1, z0, z1) {
    const ring = (z) => [
      [x0, y1, z],
      [x1, y1, z],
      [x1, y0, z],
      [x0, y0, z]
    ]
    const a = ring(z0),
      b = ring(z1)
    if (lite) {
      // The chase camera sees the top, outer side and rear of small trim.
      // Full meshes remain available in the hangar and in photo mode.
      quad(mat, a[0], b[0], b[1], a[1])
      quad(mat, a[1], b[1], b[2], a[2])
      quad(mat, b[3], b[2], b[1], b[0])
      return
    }
    loft([a, b], [mat, mat, mat], mat)
    if (x0) quad(mat, a[3], b[3], b[0], a[0])
  }
  const formula = k === 8,
    truck = k === 6
  const nose = -length,
    tip = w * taper,
    shoulder = formula ? 0.54 : w - 0.17
  const deck = truck ? 0.8 : 0.57
  // Main shell, rocker panels and a contrasting centre stripe.
  const sections = [
    [nose, tip, h * 0.6],
    [front, shoulder, h],
    [0, formula ? 1.17 : w - 0.31, Math.max(h, 0.45)],
    [1.15, formula ? 1.58 : w - 0.1, deck],
    [2.62, formula ? 1.58 : w - 0.19, deck]
  ]
  loft(
    sections.map(([z, x, y]) => [
      [0, y, z],
      [x * 0.13, y, z],
      [x * 0.2, y, z],
      [x * 0.82, y - 0.02, z],
      [x, y - 0.19, z],
      [x, -0.29, z],
      [x * 0.91, -0.51, z],
      [0, -0.51, z]
    ]),
    [secondary, trim, paint, paint, secondary, black, black],
    black
  )
  block(black, 0, tip + 0.12, -0.53, -0.43, nose - 0.15, nose + 0.45)
  block(trim, 0, tip + 0.13, -0.46, -0.413, nose - 0.17, nose - 0.14)
  block(lamp, tip * 0.46, tip * 0.95, h * 0.6 - 0.21, h * 0.6 - 0.11, nose - 0.035, nose + 0.06)
  const cockpitEnd = truck ? back + 0.15 : Math.min(1.15, back + (k === 3 ? 0.34 : 0.92))
  const cabinRing = (z, x, y) => [
    [0, y, z],
    [x * 0.77, y, z],
    [x, y - 0.11, z],
    [cabin * 1.03, 0.32, z],
    [0, 0.32, z]
  ]
  loft(
    [
      cabinRing(wind, cabin * 0.97, Math.max(h + 0.09, 0.49)),
      cabinRing(roof, cabin * 0.83, top),
      cabinRing(back, cabin * 0.83, top),
      cabinRing(cockpitEnd, cabin * 0.98, deck + 0.08)
    ],
    [glass, glass, glass, black],
    glass
  )
  if (k !== 5 && !formula) {
    block(paint, 0, cabin * 0.67, top - 0.018, top + 0.034, roof, back)
    block(trim, 0.14, 0.21, top + 0.034, top + 0.042, roof, back)
    if (!lite)
      for (const z of [roof, back])
        quad(
          paint,
          [cabin * 0.64, top + 0.03, z],
          [cabin * 1.046, 0.43, z],
          [cabin * 1.046, 0.43, z + 0.08],
          [cabin * 0.64, top + 0.03, z + 0.08]
        )
  }
  // Tyres, outer sidewalls and turbine wheels. The hover rings remain lit.
  for (const z of [front, rear]) {
    const yc = truck ? -0.06 : -0.19,
      outer = w + 0.22
    const steps = lite ? 7 : 20
    const hub = (x, f, j) => [
      x,
      yc + r * f * Math.cos((2 * Math.PI * j) / steps),
      z + r * f * Math.sin((2 * Math.PI * j) / steps)
    ]
    for (let i = 0; i < steps; i++) {
      const a = hub(outer, 1, i),
        b = hub(outer, 1, i + 1)
      quad(black, hub(w - 0.4, 1, i), hub(w - 0.4, 1, i + 1), b, a)
      quad(black, a, b, hub(outer, 0.72, i + 1), hub(outer, 0.72, i))
      tri(lite ? trim : 'Graphite', hub(outer, 0, i), hub(outer, 0.72, i), hub(outer, 0.72, i + 1))
      if (!lite || formula) tri(black, hub(w - 0.4, 0, i), hub(w - 0.4, 1, i + 1), hub(w - 0.4, 1, i))
      if (!lite) {
        quad(
          lamp,
          hub(outer + 0.01, 0.75, i),
          hub(outer + 0.01, 0.75, i + 1),
          hub(outer + 0.01, 0.68, i + 1),
          hub(outer + 0.01, 0.68, i)
        )
        if (i % 2 === 0)
          quad(
            metal,
            hub(outer + 0.02, 0.2, i),
            hub(outer + 0.02, 0.69, i + 1),
            hub(outer + 0.02, 0.69, i + 2),
            hub(outer + 0.02, 0.2, i + 1)
          )
        tri(trim, hub(outer + 0.03, 0, i), hub(outer + 0.03, 0.21, i), hub(outer + 0.03, 0.21, i + 1))
      }
    }
    if (formula) {
      block(metal, 0.41, w - 0.29, -0.25, -0.13, z - 0.17, z + 0.17)
    } else {
      const arc = (t) => [w + 0.21, yc + 0.13 + Math.cos(t) * r, z + Math.sin(t) * r * 1.15]
      const inner = (t) => [w - 0.64, arc(t)[1] - 0.09, arc(t)[2]]
      const N = lite ? 4 : 8
      for (let i = 0; i < N; i++) {
        const u = (i / N - 0.5) * 2.8,
          v = ((i + 1) / N - 0.5) * 2.8
        quad(i === 1 ? secondary : paint, inner(u), inner(v), arc(v), arc(u))
        const lip = (t) => [w + 0.24, arc(t)[1] - 0.075, arc(t)[2]]
        quad(trim, arc(u), arc(v), lip(v), lip(u))
      }
    }
  }
  if (!formula) {
    block(black, w - 0.33, w + 0.08, -0.46, -0.27, front + r, rear - r)
    block(trim, w - 0.09, w + 0.09, -0.36, -0.29, front + r, rear - r)
  }
  // Rear number deck, light bar, diffuser and twin thrust sockets.
  block(secondary, 0, 0.54, deck - 0.04, deck + 0.02, 1.16, 2.43)
  block(black, 0, 1.65, -0.47, 0.39, 2.61, 2.75)
  block(k === 2 ? trim : lamp, 0, k === 9 ? 1.88 : 1.64, 0.395, 0.485, 2.63, 2.76)
  if (!lite)
    for (let i = 0; i < 5; i++) block(black, 0.1 + i * 0.32, 0.15 + i * 0.32, -0.6, -0.39, 2.2, 2.89)
  if (!lite) {
    for (let i = 0; i < 4; i++)
      block(black, 0.61, 1.26, deck + 0.02, deck + 0.065, 1.18 + i * 0.24, 1.3 + i * 0.24)
    block(metal, cabin * 0.94, cabin + 0.32, 0.76, 0.82, roof - 0.17, roof - 0.03)
    block(paint, cabin + 0.21, cabin + 0.54, 0.73, 0.88, roof - 0.21, roof + 0.01)
  }
  if (spoiler) {
    const width = formula ? 1.65 : w + 0.27
    block(black, 1.27, 1.37, 0.33, spoiler, 2.09, 2.36)
    block(secondary, 0, width, spoiler, spoiler + 0.095, 1.98, 2.57)
    block(trim, 0, width, spoiler + 0.09, spoiler + 0.15, 2.49, 2.59)
    block(paint, width - 0.09, width, spoiler - 0.28, spoiler + 0.18, 1.9, 2.64)
  }
  switch (k) {
    case 0: // GT bonnet vents
      for (let i = 0; i < 3; i++)
        block(black, 0.48, 1.05, h + 0.014, h + 0.08, front - 0.4 + i * 0.22, front - 0.29 + i * 0.22)
      break
    case 1:
    case 4:
    case 9: // Multi-element front splitters
      block(secondary, tip * 0.42, w + 0.13, -0.34, -0.21, nose - 0.09, front + 0.13)
      block(trim, w - 0.11, w + 0.12, -0.36, k === 4 ? 0.56 : 0.25, nose - 0.06, front + 0.15)
      if (k === 4) block(paint, 0, 0.082, 0.5, 1.3, back, 2.22)
      if (k === 9) block(lamp, w + 0.12, w + 0.16, -0.21, 0.26, nose, front)
      break
    case 2: // Supercharger
      block(metal, 0, 0.5, h, h + 0.31, front - 0.46, front + 0.35)
      block(black, 0, 0.44, h + 0.04, h + 0.26, front - 0.48, front - 0.45)
      break
    case 3:
      block(black, 0, 0.84, h * 0.6, h * 0.6 + 0.27, nose - 0.14, nose + 0.17)
      for (let j = 0; j < 2; j++)
        block(
          'Core',
          0.05 + j * 0.42,
          0.39 + j * 0.42,
          h * 0.6 + 0.02,
          h * 0.6 + 0.24,
          nose - 0.16,
          nose - 0.13
        )
      block(paint, 0, 0.42, top, top + 0.16, roof + 0.14, roof + 0.56)
      break
    case 5:
    case 7:
      block(metal, 0.61, 0.71, 0.55, top + 0.11, back + 0.22, back + 0.37)
      block(trim, 0, 0.71, top + 0.06, top + 0.15, back + 0.22, back + 0.37)
      break
    case 6:
      block(black, 0, 1.4, deck, deck + 0.03, 0.49, 2.45)
      block(paint, 1.39, 1.63, deck - 0.12, deck + 0.34, 0.35, 2.59)
      block(secondary, 0, 1.58, deck - 0.09, deck + 0.27, 2.43, 2.62)
      block(black, 0, 1.1, top, top + 0.24, roof + 0.08, roof + 0.31)
      block(lamp, 0.04, 1.06, top + 0.05, top + 0.19, roof + 0.05, roof + 0.1)
      break
    case 8:
      block(paint, 0, 2.17, -0.43, -0.31, nose - 0.11, nose + 0.81)
      block(secondary, 0, 1.93, -0.22, -0.13, nose + 0.4, nose + 0.92)
      block(trim, 1.98, 2.18, -0.48, 0.12, nose - 0.15, nose + 0.91)
      block(paint, 0, 0.38, 0.48, 1.48, back + 0.05, 0.88)
      break
  }
  cache.set(key, panels)
  return panels
}
