import { atmosphere } from './horizon.js'
import { climate } from './climate.js'
import {
  DataTexture,
  RepeatWrapping,
  LinearMipmapLinearFilter,
  LinearFilter,
  BufferGeometry,
  BufferAttribute,
  Color,
  Mesh,
  MeshBasicMaterial
} from 'three'

// Colors run from deep occlusion through reflected canyon light to direct sun.
// We bake the directional lighting into the facets once, independent of the
// vehicle lighting. Every section is one draw call and shares the scene fog.
const sandstone = [
  [0x281939, 0x51223a, 0x873038, 0xb44833, 0xe4753d, 0xffaa59, 0xffdf9d],
  [0x13122b, 0x2a1d50, 0x52316e, 0x7d408a, 0xc35799, 0xfa8699, 0xffd2a7],
  [0x372235, 0x713136, 0x9d4431, 0xbf632f, 0xe99340, 0xffc961, 0xffeda6]
]

function swatches(variant, id) {
  const weather = climate(id)
  const stops =
    id < 4
      ? sandstone[variant].map((hex) => new Color(hex))
      : [
          new Color(weather.shade).multiplyScalar(0.35),
          new Color(weather.shade),
          new Color(weather.shade).lerp(new Color(weather.lit), 0.09),
          new Color(weather.shade).lerp(new Color(weather.lit), 0.24),
          new Color(weather.shade).lerp(new Color(weather.lit), 0.56),
          new Color(weather.lit),
          new Color(weather.lit).lerp(new Color(weather.sky[4]), 0.56)
        ]
  return Array.from({ length: 256 }, (_, i) => {
    const u = (i * (stops.length - 1)) / 255
    const index = Math.min(stops.length - 2, Math.floor(u))
    return stops[index].clone().lerp(stops[index + 1], u - index)
  })
}

function randomSource(seed) {
  return (low = 0, high = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return low + ((high - low) * seed) / 4294967296
  }
}

function rockFaces(colors) {
  // 9 values per triangle. Grow only when a complex arch needs more room.
  let positions = new Float32Array(90000),
    rgb = new Uint16Array(90000)
  let count = 0
  function vertex(v, light) {
    const color = colors[Math.max(0, Math.min(255, ((light + v.shade) * 255) | 0))]
    if (count >= positions.length) {
      const xyz = new Float32Array(count * 2),
        colors = new Uint16Array(count * 2)
      xyz.set(positions)
      colors.set(rgb)
      positions = xyz
      rgb = colors
    }
    positions[count] = v.x
    positions[count + 1] = v.y
    positions[count + 2] = v.z
    rgb[count] = color.r * 65535
    rgb[count + 1] = color.g * 65535
    rgb[count + 2] = color.b * 65535
    count += 3
  }

  function triangle(a, b, c, layer) {
    const ux = b.x - a.x,
      uy = b.y - a.y,
      uz = b.z - a.z
    const vx = c.x - a.x,
      vy = c.y - a.y,
      vz = c.z - a.z
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
    const sun = (0.34 * nx + 0.21 * ny - 0.92 * nz) * inv
    const light =
      layer + 0.295 + 0.25 * ny * inv + 0.14 * sun + 0.24 * Math.min(1, Math.max(0, (sun + 0.1) * 2.9))
    vertex(a, light)
    vertex(b, light)
    vertex(c, light)
  }

  function join(a, b, layer = 0) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      triangle(a[i], b[i], b[j], layer)
      triangle(a[i], b[j], a[j], layer)
    }
  }

  function geometry() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions.subarray(0, count), 3))
    geo.setAttribute('color', new BufferAttribute(rgb.subarray(0, count), 3, true))
    geo.computeBoundingSphere()
    return geo
  }
  return { triangle, join, geometry }
}

// Elevation, radius and local reflectance of each stratum. Undercuts below
// harder caprock and branching fins give the canyon its changing silhouette.
const profiles = {
  mesa: [
    [0, 1.8, 0],
    [0.16, 1.39, 0.02],
    [0.25, 1.14, 0.01],
    [0.32, 1.09, -0.02],
    [0.35, 1.01, 0.045],
    [0.58, 0.97, 0.01],
    [0.61, 0.98, 0.04],
    [0.63, 0.97, 0.08],
    [0.66, 0.93, 0.02],
    [0.85, 0.9, -0.02],
    [0.87, 0.95, -0.055],
    [0.95, 0.95, 0.025],
    [1, 0.8, 0.065]
  ],
  fin: [
    [0, 2.1, 0],
    [0.24, 1.36, 0.03],
    [0.29, 1.21, 0],
    [0.39, 1.02, 0.035],
    [0.63, 0.99, 0],
    [0.69, 0.83, 0.045],
    [0.83, 0.8, 0],
    [0.85, 0.91, -0.05],
    [0.96, 0.9, 0.035],
    [1, 0.72, 0.07]
  ],
  shelf: [
    [0, 1.52, 0],
    [0.33, 1.16, 0.02],
    [0.46, 1.01, -0.01],
    [0.63, 1.04, 0.04],
    [0.68, 0.94, 0.045],
    [0.92, 0.91, 0],
    [1, 0.72, 0.02]
  ],
  ridge: [
    [0, 1.8, 0],
    [0.43, 1.1, 0],
    [0.59, 0.71, 0.03],
    [0.94, 0.52, 0],
    [1, 0.38, 0.01]
  ],
  rubble: [
    [0, 1.26, 0],
    [0.44, 1, -0.005],
    [0.84, 0.84, 0.02],
    [1, 0.57, 0.03]
  ]
}

const sectionLength = 144
const bridges = [565, 1475, 2560, 3470, 4420, 5310]

function section(course, variant, index, colors, id) {
  const start = index * sectionLength
  const rand = randomSource(343012 + id * 71727 + index * 321531)
  const faces = rockFaces(colors)
  // The road is smooth on metre scales; sample its lateral position just once
  // at each metre rather than evaluating the spline at every rock vertex.
  const margin = 230 // Largest possible rock footprint, including the talus.
  const first = start - margin
  const clearance = new Float32Array(sectionLength + 2 * margin + 1)
  const roadX = Float32Array.from({ length: sectionLength + 2 * margin + 1 }, (_, j) => {
    const point = course(first + j)
    clearance[j] = point.stunt ? 36 : 0
    return point.x
  })

  // Continuous dunes across section boundaries. Use world-space waves, so
  // restarting or skipping ahead doesn't need earlier terrain in memory.
  function sand(s, offset) {
    return (
      course(s).y -
      8.6 +
      1.4 * Math.sin(s * 0.087 + offset * 0.23) +
      2.15 * Math.sin(s * 0.042 - offset * 0.075) +
      1.1 * Math.sin(s * 0.033 + offset * 0.041)
    )
  }
  const offsets = [-360, -156, -85, -51, -36, -24, -16, -9, 0, 9, 16, 24, 36, 51, 85, 156, 360]
  let last
  for (let s = start; s <= start + sectionLength; s += 12) {
    const row = offsets.map((offset) => ({
      x: course(s).x + offset,
      y: sand(s, offset),
      z: -s,
      shade: -0.25 + 0.13 * Math.sin(offset * 0.12 + s * 0.045)
    }))
    if (last)
      for (let j = 1; j < row.length; j++) {
        faces.triangle(last[j - 1], last[j], row[j], 0)
        faces.triangle(last[j - 1], row[j], row[j - 1], 0)
      }
    last = row
  }

  function butte(x, s, rx, rz, h, shape) {
    const center = course(s)
    const offset = x - center.x
    if (center.stunt) x += Math.sign(offset) * 36
    // Each environment has a different erosion pattern. Neon Rift has tall,
    // tilted fins, while Helio Peaks has steeply tapered sandstone caps.
    const tall = shape === 'fin'
    const monument = shape === 'shelf' && rx > 15
    const fractured = variant === 1 && (tall || shape === 'mesa')
    const windworn = variant === 2 && (tall || monument || shape === 'mesa')
    if (fractured) h *= 1.22
    if (tall && variant === 0) h *= 1.11
    const side = Math.sign(offset)
    const small = shape === 'rubble'
    const base = sand(s, offset) - (small ? h * 0.25 : 3)
    // Low shelves under the starting sun give way to alternating narrow
    // ravines and wide valleys as the track bends through the plateau.
    if (s > 0 && s < 410) {
      const away = Math.min(1, Math.abs(x / (s + 9) - 0.12) * 1.65)
      const skyline = 0.042 + (tall ? 0.265 : 0.19) * away + 0.038 * Math.sin(0.084 * s - 0.147 * x)
      h = Math.min(h, Math.max(8, 4 - base + Math.hypot(x, s) * skyline))
    }
    const n = { mesa: 17, fin: 10, shelf: 10, ridge: 8, rubble: 5 }[shape]
    const layers = profiles[shape]
    const rotation = rand(-0.28, 0.28),
      cs = Math.cos(rotation),
      sn = Math.sin(rotation)
    const skew = rand(-0.19, 0.19) * (fractured ? 2.4 : 1)
    const slope = rand(-0.055, 0.055) * (fractured ? 2.5 : 1)
    const taper = rand(-0.17, 0.07) - (windworn ? 0.43 : tall ? 0.25 : monument ? 0.22 : 0.035)
    const bedding = rand(0.75, 1.39)
    const tint = rand(-0.03, 0.05)
    const power = rand(0.53, 0.91)
    const corner = (t) => Math.sign(t) * Math.pow(Math.abs(t), power)
    const rim = Array.from({ length: n }, (_, i) => {
      const a = ((i + rand(-0.27, 0.27)) * Math.PI * 2) / n
      const r = rand(0.8, 1.18)
      const u = corner(Math.cos(a)) * r,
        v = corner(Math.sin(a)) * r
      return {
        x: (cs * u - sn * v) * rx,
        z: (sn * u + cs * v) * rz,
        y: slope * u + rand(-0.019, 0.019),
        tint: rand(-0.026, 0.026)
      }
    })
    let previous
    for (const [elevation, radius, tone] of layers) {
      const t = Math.pow(elevation, bedding)
      const ring = rim.map((p) => {
        const scale = Math.max(0.12, radius + taper * t + rand(-0.038, 0.038))
        const z = p.z * scale - s
        const edge =
          roadX[Math.round(-z - first)] + side * (13.8 + clearance[Math.round(-z - first)] + rz * 0.14)
        // Leave room for banks and markers even on the tightest bends.
        const px = x + skew * rx * t + p.x * scale
        return {
          x: side * Math.max(edge * side, px * side),
          y: base + h * (t + p.y + rand(-0.006, 0.006)),
          z,
          shade: tint + p.tint + 0.22 * t - 0.068
        }
      })
      if (previous) faces.join(previous, ring, tone)
      previous = ring
    }
    const top = { x: x + skew * rx, y: base + h * 1.006, z: -s, shade: tint + 0.09 }
    for (let j = 0; j < n; j++) faces.triangle(top, previous[(j + 1) % n], previous[j], 0.02)
  }

  // At the start we frame an opening for the sun and the first bend.
  if (index === 0) {
    for (const args of [
      [-40, 32, 15, 12, 30, 'mesa'],
      [-33, 40, 7, 7, 22, 'shelf'],
      [-25, 45, 6, 6, 15, 'shelf'],
      [-56, 86, 15, 16, 46, 'mesa'],
      [-65, 93, 9, 12, 51, 'fin'],
      [-48, 80, 5, 6, 41, 'fin'],
      [-38, 83, 6, 8, 31, 'fin'],
      [-34, 88, 11, 13, 20, 'shelf'],
      [-25, 88, 7, 10, 14, 'shelf'],
      [-24, 129, 12, 15, 27, 'mesa'],
      [-21, 130, 5, 7, 38, 'fin'],
      [-13, 137, 3, 6, 24, 'fin'],
      [39, 46, 13, 12, 34, 'shelf'],
      [29, 41, 6, 8, 23, 'fin'],
      [35, 73, 8, 8, 28, 'mesa'],
      [53, 94, 13, 16, 42, 'mesa'],
      [42, 92, 6, 5, 33, 'fin'],
      [40, 122, 7, 10, 22, 'shelf']
    ])
      butte(...args)
  }

  for (const side of [-1, 1]) {
    const place = (s, offset, rx, rz, h, shape) => {
      if (shape !== 'rubble' && s > 395) {
        const valley = 0.5 + 0.5 * Math.sin(s * 0.014 + 1.4 * side + variant)
        h *= 0.46 + 0.65 * valley
        offset += 42 * (1 - valley) ** 3
      }
      butte(course(s).x + side * offset, s, rx, rz, h, shape)
    }
    for (let i = 0; i < 3; i++) {
      const s = start + (i + rand(0.05, 0.95)) * 48
      place(s, rand(137, 206), rand(34, 69), rand(32, 70), rand(51, 125), 'ridge')
    }
    for (let i = 0; i < 2; i++) {
      const s = start + (i + rand(0.15, 0.85)) * 72
      const offset = rand(76, 126),
        height = rand(45, 91)
      place(s, offset, rand(17, 36), rand(24, 42), height, 'shelf')
      place(s - 25, offset - 8, rand(6, 15), rand(8, 26), height * rand(0.58, 1.2), 'fin')
    }
    if (index !== 0) {
      const narrow = rand() > 0.27
      for (let i = 0; i < 2; i++) {
        const s = start + (i + rand(0.12, 0.88)) * 72
        const rx = rand(8, 20),
          rz = rand(8, 21)
        const offset = rx + (narrow ? rand(16, 33) : rand(34, 51))
        const h = rand(28, 64)
        place(s, offset, rx, rz, h, 'mesa')
        place(s + rz * 0.73, offset - rx * 0.51, rx * 0.49, rz * 0.56, h * rand(0.7, 1.22), 'fin')
        place(s - rz * 0.45, offset - rx * 0.77, rx * 0.47, rz * 0.68, h * rand(0.36, 0.84), 'fin')
        place(s + rz, offset - rx * 0.86, rx * 0.84, rz * 0.8, h * 0.46, 'shelf')
      }
    }
    for (let i = 0; i < 5; i++) {
      const s = start + (i + rand()) * (sectionLength / 5)
      place(s, rand(19, 35), rand(4, 11), rand(6, 11), rand(8, 17), 'shelf')
      for (let j = 0; j < 2; j++) {
        const r = rand(1.1, 4)
        place(s + rand(-9, 9), rand(15, 24), r, r * rand(0.7, 1.7), r * rand(1, 2.1), 'rubble')
      }
    }
  }

  // Span the track with a natural bridge. Loft a weathered cross-section
  // along the arch, joining it to two independently eroded abutments.
  for (const s of bridges) {
    if (s < start || s >= start + sectionLength || course(s).stunt) continue
    const { x, y } = course(s)
    const width = rand(30, 39),
      rise = rand(34, 43)
    for (const side of [-1, 1]) {
      butte(x + side * width, s, 13, 15, rise + rand(23, 37), 'mesa')
      butte(x + side * (width + 9), s - 7, 8, 9, rise + rand(7, 17), 'fin')
    }
    let previous
    for (let i = -9; i <= 9; i++) {
      const t = i / 9
      const lower = rise - (rise - 19) * (1 - Math.sqrt(1 - t * t)) + rand(-1.1, 1.1)
      const upper = rise + 12 + 2 * Math.sin(4 * t) + rand(-1.5, 1.5)
      const d = 6.9 + 3 * t * t + rand(-1.3, 1.3)
      const ring = [
        [0.01, 0.66],
        [0.17, 0.94],
        [0.33, 1],
        [0.61, 0.95],
        [0.69, 1.02],
        [0.9, 1],
        [1, 0.82],
        [0.98, -0.81],
        [0.75, -0.96],
        [0.49, -1],
        [0.12, -0.93],
        [0, -0.55]
      ].map(([f, z]) => ({
        x: x + width * t + rand(-0.55, 0.55),
        y: y + lower + (upper - lower) * f,
        z: -s + d * z,
        shade: 0.17 * f + 0.01
      }))
      if (previous) faces.join(previous, ring)
      previous = ring
    }
  }
  return faces.geometry()
}

// A small seamless material tile stores granules and sediment layers in
// separate channels. The shader projects it in the plane of each cliff.
function strata() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    rand = randomSource(579)
  const layers = Array.from({ length: n }, () => rand())
  const grain = Array.from({ length: n * n }, () => rand())
  const value = (x, y) => grain[(x & 255) + ((y & 255) << 8)]
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      const warp = 3 * Math.sin((x * Math.PI) / 64) + 4 * Math.sin(((x + 2 * y) * Math.PI) / 128)
      const layer = Math.round(y + warp) & 255
      data[i] =
        255 *
        (0.23 * value(x, y) +
          0.21 * value(x >> 1, y >> 1) +
          0.18 * value(x >> 2, y >> 2) +
          0.38 * value(x >> 3, y >> 3))
      data[i + 1] = 255 * (0.48 * layers[layer] + 0.32 * layers[layer >> 2] + 0.2 * layers[layer >> 4])
      data[i + 2] = 255 * value(x, y)
      data[i + 3] = 255
    }
  const t = new DataTexture(data, n, n)
  t.wrapS = t.wrapT = RepeatWrapping
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
export function createTerrain(scene, course, variant = 0, id = variant) {
  const colors = swatches(variant, id)
  const material = new MeshBasicMaterial({ vertexColors: true })
  const tile = strata()
  const world = climate(id).world
  const time = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.strata = { value: tile }
    shader.uniforms.biome = { value: world }
    shader.uniforms.clock = time
    shader.vertexShader =
      'varying vec3 rock;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrock=position;')
    shader.fragmentShader =
      'varying vec3 rock; uniform sampler2D strata; uniform float biome, clock;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 crag=abs(normalize(cross(dFdx(rock),dFdy(rock))));
      vec2 uvStone=vec2(crag.x>crag.z?rock.z:rock.x,rock.y);
      if(crag.y>.74) uvStone=rock.xz;
      vec3 bands=texture2D(strata,uvStone*.055).rgb;
      vec3 grain=texture2D(strata,uvStone*.24).rgb;
      float shadow=.35*(bands.r-.5)+.4*(bands.g-.5)+.35*(grain.r-.5)+.15*(grain.b-.5);
      float ledge=rock.y*.51+.68*bands.b+.12*grain.g+sin(rock.z*.18+rock.x*.1)*.36;
 float seam=abs(fract(ledge)-.5);
 float erosion=1.-smoothstep(.0,.08+fwidth(ledge),seam);
 float striation=smoothstep(.1,.8,fract(ledge));
 float relief=(1.-crag.y)*(1.-smoothstep(.05,.42,fwidth(ledge)));
 diffuseColor.rgb*=max(.18,1.+shadow*1.35+relief*(.18*striation-.34*erosion-.12));
 diffuseColor.rgb+=vec3(.048,.028,.014)*relief*striation*bands.g;
 diffuseColor.rgb*=.78+.22*smoothstep(-3.,14.,rock.y+bands.b*2.);
      diffuseColor.rgb+=.04*pow(crag.y,5.)*bands.r;
      // Emissive mineral fissures follow the same continuous world-space
      // projection as the rock so streaming chunks never reset animation.
      if(biome==5.||biome==9.){
        float phase=sin(rock.y*.6+clock*1.85)*.19;
        vec2 crack=rock.xz*.12+bands.gr*.6+rock.y*.02;
        float vein=abs(sin(crack.x+sin(crack.y*1.6))+cos(crack.y+sin(crack.x*.77)));
        vec3 heat=biome==5.?vec3(1.,.126,.01):vec3(.25,.32,1.);
        float hot=exp(-23.*vein);
        diffuseColor.rgb*=.63;
        diffuseColor.rgb+=(.24*exp(-3.2*vein)+hot*(2.+phase))*heat;
        diffuseColor.rgb+=vec3(.55,.26,.11)*pow(hot,3.);
      }
      if(biome==4.){
        vec2 uv=rock.xz*.37+rock.y*.22+clock*.21;
        float light=abs(sin(uv.x+sin(uv.y+clock*.42))+cos(uv.y+sin(uv.x*.83)));
        diffuseColor.rgb+=vec3(.015,.41,.36)*exp(-6.*light)*(.18+.82*crag.y);
      }
      if(biome==6.)diffuseColor.rgb+=vec3(.42,.66,.84)*smoothstep(.6,.87,crag.y+shadow*.72);

    `
      )
  }
  atmosphere(material, time)
  const visible = new Map()
  function update(s, t = 0) {
    time.value = t
    const first = Math.floor((s - 78) / sectionLength)
    const last = Math.floor((s + 650) / sectionLength)
    for (const [index, mesh] of visible) {
      if (index < first || index > last) {
        scene.remove(mesh)
        mesh.geometry.dispose()
        visible.delete(index)
      }
    }
    for (let index = first; index <= last; index++) {
      if (visible.has(index)) continue
      const mesh = new Mesh(section(course, variant, index, colors, id), material)
      mesh.name = 'Canyon ' + index
      scene.add(mesh)
      visible.set(index, mesh)
    }
  }
  function dispose() {
    for (const mesh of visible.values()) {
      scene.remove(mesh)
      mesh.geometry.dispose()
    }
    visible.clear()
    tile.dispose()
    material.dispose()
  }
  update(0)
  return { update, dispose }
}
