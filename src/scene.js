import { trainingLine } from './training-line.js'
import { trainingGate } from './training-gate.js'
import { district } from './district.js'
import { surroundings } from './horizon.js'
import { altitude } from './storm.js'
import { deckShadow, stormLight, vortices } from './cinema.js'
import { fluxRings } from './flux-rings.js'
import { vectorWorld } from './vector.js'
import { createCombatFX } from './combatfx.js'
import { flightPath } from './flight.js'
import { tracks } from './course.js'
import { createCity } from './city.js'
import { createGhost } from './ghost.js'
import { createSparks } from './sparks.js'
import { gates, obstacles, speedLines } from './effects.js'
import * as T from 'three'
import { driftFX } from './drift-fx.js'
import { createSky } from './sky.js'
import { road } from './road.js'
import { createTerrain } from './terrain.js'
import { createSignage } from './signage.js'
import { loadShip, makeShips } from './ships.js'
import { clamp, mix } from './race.js'

export async function createWorld(canvas) {
  // The backbuffer's sample count is fixed for the context lifetime.
  // Keep hardware MSAA, avoid four costly software samples on CPU drivers.
  const probe = document
    .createElement('canvas')
    .getContext('webgl2', { powerPreference: 'high-performance' })
  const info = probe?.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!info &&
    /swiftshader|llvmpipe|software rasterizer/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL))
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !software,
    alpha: false,
    powerPreference: 'high-performance'
  })
  let town,
    vector,
    previousPaint = 0,
    late = 0,
    vectorFrames = 0,
    anchor = 0
  let parked,
    lastHeading,
    lastGarage,
    animated = false,
    lastPreview = 0
  const scene = new T.Scene()
  // Share flight cues and their GPU resources when auto quality changes.
  const flight = new T.Group()
  scene.add(flight)
  const gate = trainingGate(flight)
  const spray = driftFX(flight)
  const camera = new T.PerspectiveCamera(48, 1, 0.16, 900)
  const ambience = surroundings(scene, camera)
  const sky = createSky(scene)
  const cockpit = canopy(camera)
  let lastTeam = false,
    paintId = 0
  flight.add(camera)
  const streaks = speedLines(camera)
  const sparks = createSparks(scene)
  let combatFX
  const hemi = new T.HemisphereLight(0xfff8ef, 0xffb5a8, 1.83)
  const sun = new T.DirectionalLight(0xffdeb5, 2.75)
  sun.position.set(4, 6, -8)
  const fill = new T.DirectionalLight(0xe4ecff, 1.53)
  fill.position.set(3, 6, 5)
  const rim = new T.DirectionalLight(0xffa448, 2.4)
  rim.position.set(-6, 1, -4)
  scene.add(hemi, sun, fill, rim)
  const model = await loadShip()
  const ships = makeShips(scene, model)
  ships[0].group.traverse((o) => o.layers.enable(1))
  const wake = vortices(scene)
  const shadow = deckShadow(renderer, scene, sun, ships[0]),
    lightning = stormLight(scene)
  const ghost = createGhost(flight, model)
  let course,
    arches,
    route,
    stage = [],
    scenery = [],
    staticTrack,
    quality = 1
  function resize(scale = quality) {
    parked = null
    late = previousPaint = anchor = vectorFrames = 0
    quality = scale
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight
    renderer.setDrawingBufferSize(
      w,
      h,
      Math.min(devicePixelRatio, 1.75, Math.sqrt(2650000 / (w * h))) * scale
    )
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', () => resize())
  function setTrack(race) {
    stage.forEach((part) => part.dispose())
    // Changing training sectors only swaps obstacles and the guide. Keep
    // the GPU textures for the road, land and signs on the same base course.
    const standard = race.track === tracks[race.variant] && !race.custom && !race.daily && !race.flux
    if (!standard || staticTrack !== race.track) {
      scenery.forEach((part) => part.dispose())
      staticTrack = standard ? race.track : null
      const v = race.variant
      const n = tracks[v].theme ?? v % 4
      const path = flightPath(race.course, race.track)
      course = path.course
      sky.theme(n, v, { sun, hemi, fill, rim })
      const land =
        n === 3 ? createCity(scene, path.ground, n, v) : createTerrain(scene, path.ground, n, v)
      arches = gates(flight, race.track, course)
      scenery = [
        road(scene, course, n === 3 ? 1 : n, v),
        {
          update(s, ...args) {
            const { z, pitch } = course(s)
            // Stream the section behind the loop too, visible at its summit.
            land.update(-z - 128 * (1 - Math.cos(pitch)) - 55 * Math.abs(Math.sin(pitch)), ...args)
          },
          dispose: land.dispose
        },
        createSignage(scene, course, n, race.track.length, v),
        arches
      ]
    }
    stage = [obstacles(scene, race, course)]
    route = race.practice ? trainingLine(flight, race, course) : null
    if (route) stage.push(route)
    if (race.flux) stage.push(fluxRings(scene, course, race.flux.gates))
  }
  function render(race, t, menu, garage = false, heading = 0, boost = 0) {
    if (race.free) {
      town ??= district(renderer, ships[0])
      town(race, t, camera.aspect)
      return
    }
    // Don't queue identical expensive menu frames on software WebGL while
    // the player is trying to open an online lobby.
    const still = software && menu === 1 && !race.online
    if (
      still &&
      parked === race &&
      garage === lastGarage &&
      lastHeading === heading &&
      (!garage || !animated || t - lastPreview < 0.25)
    )
      return
    parked = still ? race : null
    lastHeading = heading
    lastGarage = garage
    lastPreview = t
    if (race.autoView && !race.photo) {
      const now = performance.now()
      // A pause, tab switch or one-off shader compile is not a slow device.
      const elapsed = now - previousPaint
      if (!previousPaint || elapsed > 300) {
        late = vectorFrames = anchor = 0
      } else late = Math.max(0, late + (elapsed > 23 ? 1 : -0.5))
      previousPaint = now
      // Stay on the economical view for the remainder of this race only.
      // Give adaptive resolution a chance before dropping scene detail.
      if (race.vector || software || (late >= 12 && (quality <= 0.65 || elapsed > 75))) {
        if (!race.vector && quality > 0.67) resize(0.64)
        race.vector = true
        if (!anchor) anchor = now
        else if (++vectorFrames >= 60) {
          const avg = (now - anchor) / vectorFrames
          if (avg > 18.2 && quality > 0.48) resize(Math.max(0.48, quality - 0.08))
          else if (avg < 16.95 && late < 1) {
            const ceiling = software ? 0.64 : 1
            if (quality < ceiling) resize(Math.min(ceiling, quality + 0.04))
          }
          vectorFrames = 0
          anchor = now
        }
      }
    } else {
      anchor = vectorFrames = previousPaint = late = 0
    }
    for (let i = 0; i < race.enemies.length; i++)
      ships[i + 1]?.remote(race.enemies[i].airframe, race.enemies[i].look)
    if (race.spectator) ships[0].remote(race.player.airframe, race.player.look)
    const c = race.online?.rockets && race.combat
    const p =
      c && (Math.abs(c.offsetS) > 0.001 || Math.abs(c.offsetX) > 0.001)
        ? {
            ...race.player,
            s: Math.max(0, race.player.s + c.offsetS),
            x: clamp(race.player.x + c.offsetX, -8.91, 8.91)
          }
        : race.player

    const { x, y, z, dx, air: baseAir, flightPitch } = course(p.s)
    const height = altitude(p),
      air = baseAir + height
    const aspect = camera.aspect
    const portrait = aspect < 0.98
    const tight = clamp(1.65 / aspect, 1, 1.43)
    const turn = Math.atan(dx)
    const calm = !!race.calm
    const shake = calm ? 0 : p.impact * 0.39
    const thrust = calm ? 0 : boost
    const slide = Math.min(1, Math.abs(p.vx) / 20) * (p.drifting ? 1 : 0)
    const wide = race.wide ? 1 : 0
    const crest = (1 - Math.cos(flightPitch)) * 0.5
    const cy = 4.38 + wide * 2.15 - 1.46 * crest
    const cp = Math.cos(flightPitch),
      sp = Math.sin(flightPitch)
    const a = course(p.s + 15).dx
    const px = x + p.x
    const yaw = -Math.atan(0.74 * dx + 0.26 * a)
    const pitch = -0.161 - wide * 0.062 + flightPitch + 0.177 * crest
    const zoom = clamp((1.6 - aspect) * 15, 0, 13)
    const d = 9.65 + (race.chassis ? (portrait ? 3.5 : 1.2) : 0) + wide * 3 + zoom * 0.21
    const narrowLandscape = camera.aspect > 1 && canvas.clientHeight < 540
    const md =
      (race.chassis || ships[0].wideWing ? (garage ? 1.37 : 1.22) : garage ? 1.12 : 1) *
      (portrait ? (garage ? 7.75 : 7.1) / aspect + 1.25 : (narrowLandscape ? 9.65 : 8.93) * tight)
    const hOffset = portrait
      ? garage
        ? -0.1
        : -(0.037 + clamp((aspect - 0.47) * 0.16, 0, 0.064)) * md
      : -0.054 * md
    const tilt = Math.sin(t * 0.45) * 0.008
    camera.fov = mix(
      62 + zoom + thrust * 8 + (calm ? 0 : race.draft * 2 + slide * 2),
      portrait ? 56 : 49,
      menu
    )
    camera.position.set(
      mix(
        px - d * Math.sin(turn) + shake * Math.sin(64 * t),
        2.55 + hOffset + 0.09 * Math.sin(t * 0.33),
        menu
      ),
      mix(
        y + air + cy * cp - sp * d * Math.cos(turn) + shake * Math.sin(57 * t),
        y + 1.08 + md * (garage ? 0.44 : portrait ? 0.25 : narrowLandscape ? 0.17 : 0.196) + tilt,
        menu
      ),
      z + mix(d * Math.cos(turn) * cp + cy * sp, md, menu)
    )
    const intro = garage || race.photo ? 0 : Math.sin(menu * Math.PI)
    camera.position.x += intro * 2.8
    camera.position.y += intro * 1.7
    camera.rotation.set(
      mix(
        pitch - height * 0.011,
        garage ? (portrait ? -0.54 : -0.333) : portrait ? -0.239 : -0.102 + tilt * 0.55,
        menu
      ) -
        intro * 0.145,
      mix(yaw, portrait ? (garage ? 0 : 0.025) : 0.248 / tight + tilt, menu) + intro * 0.27,
      mix(calm ? 0 : p.roll * 0.21, 0, menu),
      'XYZ'
    )
    const inside = !!race.cockpit && !race.photo && menu === 0 && !garage
    if (inside) {
      camera.position.set(px + shake * Math.sin(t * 56) * 0.24, y + air + 2.14 * cp, z + 2.14 * sp)
      camera.fov = 74 + zoom + thrust * 6
      camera.rotation.set(flightPitch - 0.059 + 0.116 * crest, yaw, calm ? 0 : p.roll * 0.44, 'XYZ')
    }
    if (!calm && !inside && !race.photo && !menu) {
      camera.fov += Math.min(1, p.v / 140) * 2.4 + race.draft * 1.8
      camera.rotation.y -= p.vx * 0.00125
    }
    cockpit(inside, race, boost)
    ships[0].group.visible = !inside
    race.photo?.compose(camera, { x: px, y: y + air, z, flightPitch, turn })
    if (!calm && race.flux) camera.fov += 4 * Math.min(1, race.flux.you.burst * 2)
    camera.updateProjectionMatrix()
    streaks(t, calm || menu || race.photo ? 0 : Math.min(1, thrust + 0.6 * race.draft + slide * 0.36))
    gate(race, course)
    ghost(race, menu, course)
    spray(race, p, course, renderer, menu)
    if (race.vector && !race.photo) {
      arches.update(p.s)
      route?.update(p.s, t, menu, race)
      vector ??= vectorWorld(renderer, ships, flight)
      if (canvas.dataset.renderer !== 'Vector GL') canvas.dataset.renderer = 'Vector GL'
      vector(race, p, course, camera, t)
      return
    }
    if (flight.parent !== scene) scene.add(flight)
    if (canvas.dataset.renderer !== 'Detail GL') canvas.dataset.renderer = 'Detail GL'
    sky.update(
      camera,
      menu,
      t,
      Math.min(1, Math.max(0, p.s / race.track.length)),
      lightning(race, t, menu)
    )
    ambience(race, p, course, t, quality >= 1, inside, menu)
    scenery.forEach((part) => part.update(p.s, t, menu, race, quality))
    stage.forEach((part) => part.update(p.s, t, menu, race, quality))
    ships[0].kit(race.chassis || 0)
    ships[0].damage(race.hits || 0)
    ships[0].position(p, course, t, menu, heading, garage)
    const visible = (e) =>
      !e.cloak &&
      !e.out &&
      menu < 0.82 &&
      e.s > p.s - 6 &&
      e.s < p.s + 300 &&
      !(race.online && Math.abs(e.s - p.s) < 5 && Math.abs(e.x - p.x) < 4)
    if (race.rule === 'team' || race.rule === 'squad' || race.pursuit) {
      if (!race.clip && lastTeam !== race.enemies)
        race.enemies.forEach((e, i) =>
          ships[i + 1]?.paint(race.pursuit ? (i === 0 ? 4 : 0) : e.team === 0 ? 1 : 2)
        )
      lastTeam = race.enemies
    } else if (lastTeam) {
      for (let i = 1; i < ships.length; i++) ships[i].paint((paintId + 1 + ((i - 1) % 5)) % 6)
      lastTeam = false
    }
    for (let i = 1; i < ships.length; i++) {
      const enemy = race.enemies[i - 1]
      ships[i].group.visible = !!enemy && visible(enemy)
      if (ships[i].group.visible) {
        enemy.police = !!race.pursuit
        ships[i].kit(enemy.kit ?? i % 3)
        ships[i].position(enemy, course, t, 0, 0, false, enemy.s - p.s)
      }
    }
    wake(race, p, course, menu, boost, height)
    shadow(p, quality, air, menu, !software || quality >= 1)
    sparks(race, t, course)
    if (race.combat) combatFX ??= createCombatFX(scene, camera)
    combatFX?.(race, course, menu, quality)
    renderer.render(scene, camera)
    race.photo?.capture(canvas)
  }
  return {
    render,
    software,
    setTrack,
    resize,
    paint(index, workshop, updateGrid = true) {
      parked = null
      animated = workshop?.enabled && [1, 5].includes(workshop.pigment)
      // Garage colour sliders update the hero, not the entire starting grid.
      ships[0].paint(index, workshop)
      if (!updateGrid) return
      lastTeam = false
      paintId = index
      for (let i = 1; i < ships.length; i++) ships[i].paint((index + 1 + ((i - 1) % 5)) % 6)
    }
  }
}

// Construct a tapered angular pressure frame in camera space. The canopy
// sill is closer to the pilot than its nose. Both track camera FOV, while
// the moving horizon, roll and head movement belong to the world outside.
function canopy(camera) {
  const frame = new T.Group()
  camera.add(frame)
  const vertices = [],
    colors = []
  const paint = new T.Color()
  function face(poly, col) {
    paint.set(col)
    const path = poly.map(([x, y]) => new T.Vector2(x, y))
    for (const triangle of T.ShapeUtils.triangulateShape(path, []))
      for (const vertex of triangle) {
        const [x, y, z = 1] = poly[vertex]
        vertices.push(x * z, y * z, -z)
        const shade = 0.83 + 0.48 * y
        colors.push(paint.r * shade, paint.g * shade, paint.b * shade)
      }
  }
  for (const dir of [-1, 1]) {
    const panel = (points, color) =>
      face(
        points.map(([x, y, z]) => [dir * x, y, z]),
        color
      )
    panel(
      [
        [0, -0.81, 1.4],
        [0.37, -0.84, 1.35],
        [0.74, -0.72, 1.1],
        [1.04, -0.42, 0.95],
        [1.04, -1.1, 0.6],
        [0, -1.1, 0.6]
      ],
      0x0b121e
    )
    panel(
      [
        [0.17, -0.87],
        [0.68, -0.767],
        [0.89, -0.598],
        [0.85, -0.71],
        [0.59, -0.82]
      ],
      0x50678a
    )
    panel(
      [
        [0.27, -0.88],
        [0.64, -0.802],
        [0.81, -0.71],
        [0.6, -0.852]
      ],
      0x163f61
    )
    panel(
      [
        [0.28, -0.876],
        [0.66, -0.788],
        [0.65, -0.803],
        [0.33, -0.879]
      ],
      0x79fafa
    )
    panel(
      [
        [0.36, -0.9],
        [0.87, -0.725],
        [0.81, -1.03],
        [0.42, -1.03]
      ],
      0x1b263b
    )
    for (let i = 0; i < 6; i++) {
      const x = 0.39 + i * 0.038,
        y = -0.919 + i * 0.013
      panel(
        [
          [x, y],
          [x + 0.026, y + 0.008],
          [x + 0.074, y - 0.118],
          [x + 0.055, y - 0.128]
        ],
        0x09111f
      )
    }
    panel(
      [
        [0.69, -0.75],
        [0.92, -0.46],
        [0.963, 0.69],
        [1.03, 0.705],
        [1.04, -0.73],
        [0.87, -0.96]
      ],
      0x0e1422
    )
    panel(
      [
        [0.703, -0.746],
        [0.931, -0.51],
        [0.968, 0.69],
        [0.986, 0.7],
        [0.96, -0.579]
      ],
      0x5d7692
    )
    panel(
      [
        [0.742, -0.728],
        [0.98, -0.508],
        [0.965, -0.579],
        [0.784, -0.72]
      ],
      0x213753
    )
    panel(
      [
        [0.759, -0.714],
        [0.946, -0.55],
        [0.944, -0.574],
        [0.83, -0.69]
      ],
      0xfe9443
    )
    panel(
      [
        [0.982, 0.415],
        [0.998, 0.78],
        [0.788, 1.02],
        [0.697, 1.02],
        [0.963, 0.7]
      ],
      0x080d18
    )
    panel(
      [
        [0.974, 0.663],
        [0.954, 0.753],
        [0.703, 1.02],
        [0.66, 1.02]
      ],
      0x43576d
    )
    panel(
      [
        [0.976, 0.673],
        [0.965, 0.715],
        [0.725, 0.978]
      ],
      0x58dff2
    )

    // Recessed titanium fasteners with bevel highlights.
    for (const [x, y] of [
      [0.94, -0.65],
      [0.975, 0.14],
      [0.879, 0.88],
      [0.696, -0.863]
    ]) {
      for (const [r, c] of [
        [0.014, 0x9daac7],
        [0.011, 0x0b1024],
        [0.006, 0x3a566d]
      ]) {
        panel(
          Array.from({ length: 6 }, (_, i) => [
            x + r * Math.cos((i * Math.PI) / 3),
            y + 1.55 * r * Math.sin((i * Math.PI) / 3)
          ]),
          c
        )
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const trim = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false
    })
  )
  trim.renderOrder = 2001
  frame.add(trim)
  const gauge = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { roll: { value: 0 }, spin: { value: 0 }, energy: { value: 0 }, boost: { value: 0 } },
      vertexShader: `
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,
      fragmentShader: `
    varying vec2 vUv;
    uniform float roll,spin,energy,boost;
    void main(){
      vec2 q=vUv*2.-1.;
      float shape=max(abs(q.x)+.24*(q.y+1.),q.y);
      if(shape>.995)discard;
      vec3 metal=vec3(.032,.046,.073);
      vec3 led=mix(vec3(.04,.88,1.),vec3(1.,.5,.022),boost);
      vec3 col=shape>.932?metal:vec3(.002,.008,.02);
      if(shape>.955)col=vec3(.096,.166,.25);
      if(shape>.974)col=vec3(.003,.007,.01);
      if(q.y>.66&&shape<.915)col=led*.74;
      vec2 p=vec2(q.x*2.,q.y);
      if(abs(q.y)<.04&&abs(q.x)<.13)col=led;
      float up=p.y+p.x*roll;
      if(abs(up)<.047&&abs(q.x)>.15&&abs(q.x)<.34)col=vec3(.91,.89,.72);
      if(abs(q.x)<.013&&q.y<.28&&q.y>-.42)col=led;
      if(abs(q.x)<.42&&abs(q.y+.69)<.11&&fract(18.*(q.x+.42))>.18)
        col=q.x+.42<.84*energy?led:metal;
      if(abs(q.x)>.44&&abs(q.x)<.56&&q.y<.32&&q.y>-.81&&fract(7.*q.y)>.23)
        col=q.y<spin*1.14-.81?led:metal;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
    })
  )
  gauge.renderOrder = 2002
  gauge.position.set(0, -0.668, -0.8)
  frame.add(gauge)
  frame.visible = false
  return function update(inside, race, boost) {
    frame.visible = inside
    if (!inside) return
    const h = Math.tan((camera.fov * Math.PI) / 360)
    frame.scale.set(camera.aspect * h, h, 1)
    const w = Math.min(0.83, 0.8 / camera.aspect)
    gauge.scale.set(w, 0.276, 1)
    const u = gauge.material.uniforms
    u.roll.value = race.player.roll
    u.spin.value = race.player.v / 134
    u.energy.value = race.energy / 100
    u.boost.value = boost
  }
}
