import { atmosphere } from './horizon.js'
import { climate } from './climate.js'
import * as T from 'three'
import { texture } from './materials.js'

const indigo = 0x121638,
  steel = 0x252758
const span = 160
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A shared atlas of lit facades, vertical marquees, bay reflections and light bars.
function cityAtlas(weather) {
  const rand = random(84)
  return texture(1024, 2048, (c) => {
    for (let id = 0; id < 16; id++) {
      c.save()
      c.translate((id % 4) * 256, Math.floor(id / 4) * 512)
      c.beginPath()
      c.rect(0, 0, 256, 512)
      c.clip()
      const neon = [weather.led, weather.lit, weather.sky[2], '#7dceff'][id % 4]
      const fill = (color, x, y, w, h) => {
        c.fillStyle = color
        c.fillRect(x, y, w, h)
      }
      function glow(x, y, w, h, color = neon) {
        c.save()
        c.shadowColor = color
        c.shadowBlur = 24
        fill(color, x, y, w, h)
        c.shadowBlur = 9
        fill(color, x, y, w, h)
        fill('#fffd', x + w * 0.22, y + h * 0.18, w * 0.56, h * 0.64)
        c.restore()
      }
      const sky = c.createLinearGradient(0, 0, 0, 512)
      sky.addColorStop(0, weather.sky[1])
      sky.addColorStop(0.34, weather.shade)
      sky.addColorStop(1, '#171344')
      fill(sky, 0, 0, 256, 512)
      if (id < 8) {
        const pitch = [19, 28, 14, 38][id % 4]
        for (let y = 32; y < 500; y += 12) {
          const bright = rand() > 0.93
          for (let x = 18; x < 242 - pitch; x += pitch) {
            const f = rand()
            c.globalAlpha = bright ? 0.8 : 0.15 + rand() * 0.7
            fill(
              f > 0.95 ? '#ffdbab' : f > 0.65 || bright ? neon : f > 0.41 ? '#32478a' : '#030623',
              x,
              y,
              pitch - 4,
              6
            )
          }
          c.globalAlpha = 1
        }
        for (let x = 8; x < 250; x += 53) fill('#070c21a8', x, 0, 4, 512)
        // Recessed floors behind panes of smoked glass and mullions.
        for (let y = 32; y < 500; y += 12) {
          fill('#04071c77', 10, y - 1, 236, 3)
          fill('#ffcbae38', 10, y + 6, 236, 1)
        }
        const reflection = c.createLinearGradient(0, 75, 246, 210)
        reflection.addColorStop(0, '#13163880')
        reflection.addColorStop(0.28, '#bfd7ff09')
        reflection.addColorStop(0.48, weather.sky[2] + '3b')
        reflection.addColorStop(0.49, weather.sky[2] + '07')
        reflection.addColorStop(0.94, '#0a0b1280')
        fill(reflection, 0, 0, 256, 512)
        for (const x of [2, 27, 217, 245]) {
          fill('#0b0e2190', x, 0, 7, 512)
          fill('#d1deff33', x + 6, 0, 1, 512)
        }

        if (id < 4) {
          glow(6, 12, 5, 480)
          glow(17, 12, 232, 5)
          if (id % 2) glow(238, 12, 5, 370)
        } else {
          for (let i = 0; i < 4; i++) glow(8, 15 + i * 114, 238, 4)
        }
      } else if (id === 8 || id === 9) {
        // Hand-drawn katakana for "neon" and "future".
        fill(neon + '30', 8, 4, 240, 504)
        glow(9, 0, 6, 512)
        glow(241, 0, 6, 512)
        const glyphs =
          id === 8
            ? [
                [
                  [110, 4, 138, 18],
                  [56, 37, 193, 37, 133, 80, 39, 114],
                  [127, 86, 127, 138],
                  [155, 82, 207, 113]
                ],
                [
                  [45, 41, 205, 41],
                  [153, 5, 153, 134, 120, 134],
                  [127, 45, 95, 84, 40, 117]
                ],
                [
                  [48, 16, 97, 46],
                  [48, 123, 111, 107, 170, 67, 206, 16]
                ]
              ]
            : [
                [
                  [68, 13, 175, 34],
                  [73, 60, 168, 80],
                  [54, 103, 192, 131]
                ],
                [
                  [70, 12, 181, 12],
                  [46, 52, 201, 52, 172, 103, 100, 135]
                ],
                [
                  [44, 89, 129, 54, 186, 6],
                  [133, 53, 133, 134]
                ]
              ]
        c.shadowColor = neon
        c.shadowBlur = 18
        c.lineCap = 'square'
        glyphs.forEach((glyph, i) =>
          glyph.forEach((points) => {
            c.beginPath()
            for (let a = 0; a < points.length; a += 2) c.lineTo(points[a], points[a + 1] + 19 + i * 167)
            c.lineWidth = 18
            c.strokeStyle = neon
            c.stroke()
            c.lineWidth = 10
            c.strokeStyle = '#fff'
            c.stroke()
          })
        )
      } else if (id === 10) {
        // Vertical breaks in reflected signage, cut into short wavelets.
        fill(weather.shade, 0, 0, 256, 512)
        for (let i = 0; i < 1700; i++) {
          const x = rand() * 256,
            y = rand() * 512
          fill(rand() > 0.5 ? '#7bbcff22' : '#03051f66', x, y, rand() * 15 + 2, rand() * 1.7 + 0.3)
        }
        for (let i = 0; i < 12; i++) {
          const x = rand() * 256,
            y = rand() * 510,
            tint = [weather.led, weather.lit, '#fffed1'][i % 3]
          for (let j = 0; j < 240; j++) {
            const offset = rand() - 0.5
            const alpha = rand() * 0.4 * (1 - Math.abs(offset) * 2)
            c.globalAlpha = alpha
            fill(
              tint,
              x + rand() * 12 + offset * rand() * 36,
              (y + offset * 280 + 512) % 512,
              rand() * 18 + 1,
              rand() * 1.8 + 0.4
            )
          }
          c.globalAlpha = 1
        }
      } else if (id === 15) fill('#ffffff', 0, 0, 256, 512)
      else {
        fill('#111634', 0, 0, 256, 512)
        for (const x of [12, 24, 226, 238]) fill('#464671', x, 0, 3, 512)
        glow(114, 0, 29, 512)
      }
      c.restore()
    }
  })
}

function district(course, id, variant, weather) {
  const cyan = parseInt(weather.led.slice(1), 16),
    pink = parseInt(weather.lit.slice(1), 16)
  const start = id * span
  const rand = random((id + 47) * 48213 + variant)
  const p = [],
    uv = [],
    colors = [],
    index = [],
    color = new T.Color()
  function quad(a, b, c, d, tint = 0xffffff, tile = 15) {
    const n = p.length / 3
    p.push(...a, ...b, ...c, ...d)
    color.setHex(tint)
    for (let j = 0; j < 4; j++) colors.push(color.r, color.g, color.b)
    const u = (tile % 4) * 0.25,
      v = 1 - Math.floor(tile / 4) * 0.25
    const inset = tile === 15 ? 0.11 : 0.004
    const l = u + inset,
      r = u + 0.25 - inset,
      top = v - inset,
      bottom = v - 0.25 + inset
    uv.push(l, bottom, r, bottom, r, top, l, top)
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  // Only the front, sides and crown of each skyscraper face the pilot.
  function block(x, z, w, d, base, top, tint, tile = 15) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      b = z - d / 2
    quad([l, base, f], [r, base, f], [r, top, f], [l, top, f], tint, tile)
    quad([r, base, b], [l, base, b], [l, top, b], [r, top, b], tint, tile)
    for (const a of [l, r]) quad([a, base, f], [a, base, b], [a, top, b], [a, top, f], tint, tile)
    quad([l, top, f], [r, top, f], [r, top, b], [l, top, b], indigo)
  }
  function tower(s, side, layer) {
    const near = layer === 0
    const w = 13 + rand() * 15 + layer * 4,
      d = 13 + rand() * 12
    let safe = course(s).stunt ? 36 : 0
    for (let j = -1; j <= 1; j++) {
      const point = course(s + j * d * 0.5)
      safe = Math.max(safe, side * (point.x - course(s).x) + (point.stunt ? 36 : 0))
    }
    let x = course(s).x + side * (21 + safe + w / 2 + layer * 34 + rand() * 8)
    let h = near ? 13 + rand() * 46 : 32 + rand() * 63 + layer * 15
    if (id === 0 && side === 1 && s > 70) {
      x += layer * 9 + 30
      h *= 0.54
    }
    const style = Math.floor(rand() * 8),
      tint = style % 4 === 1 ? pink : cyan
    const roof = h - 6
    block(x, -s, w, d, -26, roof, 0xffffff, style)
    block(x, -s, w + 0.4, d + 0.4, roof, roof + 1, steel)
    block(x, -s, w * 0.76, d * 0.76, roof + 1, h, indigo)
    block(x, -s, w * 0.79, d * 0.79, h - 0.55, h, tint)
    if (rand() > 0.47) {
      block(x, -s, w * 0.32, d * 0.5, h, h + 7, steel)
      block(x, -s, 0.66, 0.66, h + 7, h + 19, steel)
      block(x, -s, 1, 1, h + 18, h + 19, 0xff3671)
    }
    if (near && rand() > 0.32) {
      const left = x - side * w * 0.42 - 3.1,
        bot = Math.min(roof - 18, course(s).y + 4 + rand() * 5),
        front = -s + d / 2 + 0.16
      quad(
        [left, bot, front],
        [left + 6.2, bot, front],
        [left + 6.2, bot + 19, front],
        [left, bot + 19, front],
        0xffffff,
        8 + Math.floor(rand() * 2)
      )
    }
  }
  for (const side of [-1, 1]) {
    const quay = id % 5 === 2 && side < 0
    for (let i = 0; i < 5; i++) {
      const s = start + i * 32 + 12 + rand() * 7
      if (!quay && (id === 0 || rand() > 0.31)) tower(s, side, 0)
      tower(s + 11, side, 1)
      if (i % 2 === 0) tower(s - 5, side, 2)
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -start - 40 * i
    for (let x = -240; x < 240; x += 60)
      quad([x, -15, z], [x + 60, -15, z], [x + 60, -15, z - 40], [x, -15, z - 40], 0xffffff, 10)
  }

  // Cantilevered maintenance walks anchor the signs over the harbor.
  for (let s = start; s < start + span; s += 5) {
    const a = course(s),
      b = course(s + 5)
    if (a.stunt || b.stunt) continue
    for (const side of [-1, 1]) {
      const ax = a.x + side * 14.9,
        bx = b.x + side * 14.9
      quad(
        [a.x + side * 10.9, a.y - 0.18, -s],
        [ax, a.y - 0.18, -s],
        [bx, b.y - 0.18, -s - 5],
        [b.x + side * 10.9, b.y - 0.18, -s - 5],
        steel
      )
      quad(
        [ax, a.y - 0.18, -s],
        [ax, a.y - 2, -s],
        [bx, b.y - 2, -s - 5],
        [bx, b.y - 0.18, -s - 5],
        indigo
      )
    }
  }

  // Elevated transit bridges, with a segmented luminous carriage.
  if (id % 3 === 1 && !course(start + 65).stunt) {
    const s = start + 65,
      { x, y } = course(s),
      h = y + 20
    block(x, -s, 172, 6, h, h + 3, steel)
    quad([x - 86, h, -s + 3], [x + 86, h, -s + 3], [x + 86, h, -s - 3], [x - 86, h, -s - 3], indigo)
    block(x, -s, 172, 6.3, h + 0.3, h + 0.6, cyan)
    for (let i = -3; i <= 3; i++) {
      const a = x + i * 14
      block(a, -s, 13.7, 4, h + 3, h + 7, indigo)
      block(a, -s, 13.7, 4.15, h + 3.5, h + 3.9, pink)
      for (let j = -2; j <= 2; j++) block(a + j * 2.42, -s + 2.1, 2, 0.1, h + 4.6, h + 6.3, 0x91d9ff)
    }
    for (const side of [-1, 1]) block(x + side * 26, -s, 3, 5, -20, h, steel)
  }

  // The tunnel is lofted along the actual centerline, even around hairpins.
  if (id % 5 === 3 && ![0, 80, 160].some((d) => course(start + d).stunt)) {
    const profile = [
      [-18, -9],
      [-18, 10],
      [-12, 16],
      [12, 16],
      [18, 10],
      [18, -9]
    ]
    const point = (s, j, k = 1) => {
      const { x, y } = course(s)
      return [x + profile[j][0] * k, y + profile[j][1] * k, -s]
    }
    for (let i = 0; i < 16; i++) {
      const s = start + 8 + i * 9
      const tint = i % 4 === 0 ? pink : cyan
      for (let j = 0; j < profile.length - 1; j++) {
        quad(
          point(s, j),
          point(s, j + 1),
          point(s + 9, j + 1),
          point(s + 9, j),
          0xffffff,
          j === 2 ? 13 : 12
        )
        quad(point(s, j), point(s, j + 1), point(s, j + 1, 0.93), point(s, j, 0.93), tint)
        quad(
          point(s, j, 0.93),
          point(s, j + 1, 0.93),
          point(s + 1, j + 1, 0.93),
          point(s + 1, j, 0.93),
          steel
        )
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  return geo
}

export function createCity(scene, course, variant, trackId = variant) {
  const weather = climate(trackId)
  const material = new T.MeshBasicMaterial({
    map: cityAtlas(weather),
    vertexColors: true,
    side: T.DoubleSide
  })
  const time = { value: 0 }
  atmosphere(material, time, true)
  const sectors = new Map()
  function update(s, t = 0) {
    time.value = t
    const lo = Math.floor((s - 70) / span),
      hi = Math.floor((s + 610) / span)
    for (const [id, mesh] of sectors) {
      if (id < lo || id > hi) {
        mesh.geometry.dispose()
        scene.remove(mesh)
        sectors.delete(id)
      }
    }
    for (let id = lo; id <= hi; id++) {
      if (sectors.has(id)) continue
      const mesh = new T.Mesh(district(course, id, trackId, weather), material)
      mesh.layers.enable(1)
      mesh.name = 'Neon Harbor ' + id
      scene.add(mesh)
      sectors.set(id, mesh)
    }
  }
  update(0)
  return {
    update,
    dispose() {
      for (const mesh of sectors.values()) {
        scene.remove(mesh)
        mesh.geometry.dispose()
      }
      sectors.clear()
      material.map.dispose()
      material.dispose()
    }
  }
}
