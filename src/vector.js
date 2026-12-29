import * as T from 'three'
import { climate } from './climate.js'
import { carPanels } from './cars.js'
import { additions, firstCar } from './airframes.js'
import { lanes } from './race.js'
import { altitude, offset, fork } from './storm.js'

// Low-cost WebGL path: one streamed mesh, one depth buffer, same track,
// flight path and perspective camera as the detailed renderer.
export function vectorWorld(renderer, ships, flight) {
  const scene = new T.Scene()
  const geo = new T.BufferGeometry()
  const data = new T.InterleavedBuffer(new Float32Array(90000 * 6), 6).setUsage(T.StreamDrawUsage)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0))
  geo.setAttribute('tint', new T.InterleavedBufferAttribute(data, 3, 3))
  const uniforms = { haze: { value: new T.Vector3() } }
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `attribute vec3 tint; varying vec3 ink; uniform vec3 haze;
 void main(){vec4 v=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*v;ink=mix(tint,haze,smoothstep(60.,292.,-v.z));}`,
    fragmentShader: `varying vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}`
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  scene.add(mesh)
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        ...uniforms,
        top: { value: new T.Vector3() },
        middle: { value: new T.Vector3() },
        planet: { value: new T.Vector2() },
        sun: { value: new T.Vector3() }
      },
      vertexShader: `varying vec3 ray;void main(){ray=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `varying vec3 ray;uniform vec3 haze,top,middle,sun;uniform vec2 planet;
 void main(){
   vec3 d=normalize(ray);
   float r=distance(d,vec3(.33,.18,-.93));
   vec3 sky=mix(mix(haze,middle,smoothstep(.0,.29,d.y)),top,smoothstep(.16,.68,d.y));
   // Stars and a rim-lit moon only on the orbital courses.
   if(planet.y>0. && d.y>.1){
     vec2 cell=floor(d.xy*205.);
     float star=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
     sky+=vec3(.45,.6,.9)*smoothstep(.996,1.,star)*smoothstep(.15,.52,d.y);
     vec3 axis=normalize(vec3(planet.x,.34,-1.));
     vec2 uv=(d.xy-axis.xy)/planet.y;
     float radius=length(uv);
     float limb=1.-smoothstep(.985,1.01,radius);
     float shade=clamp(dot(vec3(uv,sqrt(max(0.,1.-radius*radius))),vec3(.73,.63,-.22)),0.,1.);
     vec3 globe=mix(top*.57,middle*1.38,shade)+sun*.32*shade;
     if(d.z<0.) sky=mix(sky,globe,limb)+sun*.28*exp(-abs(radius-1.)*12.);
   }
   float w=d.x*8.+d.z*4.;
   float high=.119+.14*abs(fract(w*.22)-.5)+.07*abs(fract(w*.79)-.5);
   float ridge=1.-smoothstep(high-.006,high+.006,d.y);
   float valley=1.-smoothstep(.03,.04,d.y-.09*abs(fract(w*.38)-.5));
   sky+=sun*(.015/(.03+r*r*2.)+1.-smoothstep(.066,.071,r));
   sky=mix(sky,mix(haze,top,.24),ridge*.87);
   sky=mix(sky,mix(haze,top,.52),valley*.75);
   // Give the lower hemisphere depth when the camera faces down a loop.
   sky=mix(sky,top*.48,smoothstep(.02,.93,-d.y)*.9);
   gl_FragColor=vec4(sky,1.);
 }`
    })
  )
  sky.renderOrder = 1
  sky.frustumCulled = false
  scene.add(sky)
  // 64 five-metre slots cover the full 310 m window. A slot is reusable
  // only while the track, weather, absolute distance and detail band match.
  // The ring stays bounded even when scrubbing backwards through a replay.
  const strips = new Array(64)
  let k, style, previousCourse
  const rgb = (s) => (typeof s === 'number' ? s : parseInt(s.slice(1), 16))
  function vertex(p, c, light) {
    const a = data.array
    a[k++] = p[0]
    a[k++] = p[1]
    a[k++] = p[2]
    a[k++] = ((c >> 16) * light) / 255
    a[k++] = (((c >> 8) & 255) * light) / 255
    a[k++] = ((c & 255) * light) / 255
  }
  function tri(a, b, c, t, l = 1) {
    vertex(a, t, l)
    vertex(b, t, l)
    vertex(c, t, l)
  }
  function facet(a, b, c, base, light, power = 1) {
    vertex(a, light, power)
    vertex(b, base, 1)
    vertex(c, base, 0.68)
  }
  function quad(a, b, c, d, t, l = 1) {
    tri(a, b, c, t, l)
    tri(a, c, d, t, l)
  }
  function box(x, y, z, w, h, d, c) {
    const a = [x - w, y, z - d],
      b = [x + w, y, z - d],
      e = [x + w, y, z + d],
      f = [x - w, y, z + d]
    const A = [x - w, y + h, z - d],
      B = [x + w, y + h, z - d],
      E = [x + w, y + h, z + d],
      F = [x - w, y + h, z + d]
    quad(a, b, B, A, c, 0.64)
    quad(b, e, E, B, c, 0.72)
    quad(e, f, F, E, c, 0.89)
    quad(f, a, A, F, c, 0.53)
    quad(A, B, E, F, c, 1.15)
  }
  const road = (a, x, y = 0) => [a.x + x, a.y + y * Math.cos(a.pitch), a.z + y * Math.sin(a.pitch)]
  const vec = (v, c) => v.set((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
  // Precompute the local triangles once per body. Transform directly into
  // the stream to avoid thousands of temporary point arrays per frame.
  const meshes = new Map()
  function carMesh(model) {
    if (!meshes.has(model)) {
      const groups = new Map()
      for (const [mat, a, b, c] of carPanels(model, true)) {
        if (!groups.has(mat)) groups.set(mat, [])
        const ux = b[0] - a[0],
          uy = b[1] - a[1],
          uz = b[2] - a[2]
        const vx = c[0] - a[0],
          vy = c[1] - a[1],
          vz = c[2] - a[2]
        const nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx
        const lit =
          mat === 'Plasma' || mat === 'Core'
            ? 1.2
            : 0.67 + 0.4 * Math.max(0, (ny + 0.3 * nz) / (Math.hypot(nx, ny, nz) || 1))
        groups.get(mat).push(...a, lit, ...b, lit, ...c, lit)
      }
      meshes.set(
        model,
        Array.from(groups, ([name, array]) => [name, new Float32Array(array)])
      )
    }
    return meshes.get(model)
  }
  const nozzleRing = Array.from({ length: 9 }, (_, j) => [
    Math.cos((j * Math.PI) / 4),
    0.79 * Math.sin((j * Math.PI) / 4)
  ])
  function craft(g, r, i, t, course) {
    const a = course(r.s),
      x = a.x + r.x,
      y = a.y + a.air + altitude(r),
      z = a.z
    const cos = Math.cos(a.flightPitch),
      sin = Math.sin(a.flightPitch),
      roll = r.roll || 0
    const yaw = Math.atan(a.dx) + r.vx * (r.drifting ? 0.016 : 0.006),
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const v = (u, h, d) => {
      const lift = 1.08 + h + u * roll,
        back = d * c + u * s
      return [x + u * c - d * s, y + lift * cos - back * sin, z + lift * sin + back * cos]
    }
    // Keep wings and cockpit geometry stable across the visible field.
    const ship = ships[i],
      model = r.airframe ?? ship.airframe
    const [paint, body, accent, glow] = ship.finish.map(rgb)
    const tint = r.cloak
      ? 0x305477
      : r.phase
        ? 0xb357fe
        : ship.pigment === 2
          ? 0xfbb337
          : ship.pigment === 5 && Math.sin(t * 2.76) > 0.62
            ? glow
            : ship.pigment === 1 && Math.sin(t * 2 + r.s * 0.02) > 0.22
              ? accent
              : paint
    const car = model >= firstCar
    const palette = car
      ? {
          Vermilion: tint,
          Porcelain: body,
          Amber: accent,
          Plasma: glow,
          Core: 0xe7ffff,
          Carbon: 0x13152a,
          Titanium: 0x677d9e,
          Graphite: 0x223340,
          Canopy: 0x183456
        }
      : null
    const design = additions[model - 5]
    const span = design ? Math.max(...design[5].map((p) => p[0])) : 2.68 + 0.12 * (model % 4)
    const high = design ? design[3] * 3 : 0.24 + 0.21 * model
    const nose = v(0, 0, -(design?.[1] || 3.8)),
      hood = v(0, 0.91, 0.6),
      tail = v(0, 0.21, 2.74)
    // Contact shading in road coordinates, including inverted arcs. Fade
    // out to the asphalt at the perimeter instead of a hard diamond.
    if (!a.jump && !altitude(r)) {
      const center = road(a, r.x, 0.1)
      const front = course(r.s + 3.55),
        rear = course(r.s - 3.55)
      const ring = [
        road(front, r.x - 1.7, 0.09),
        road(front, r.x + 1.7, 0.09),
        road(a, r.x + 3.3, 0.1),
        road(rear, r.x + 2, 0.09),
        road(rear, r.x - 2, 0.09),
        road(a, r.x - 3.3, 0.1)
      ]
      for (let j = 0; j < ring.length; j++) {
        vertex(center, 0x080915, 1)
        vertex(ring[j], 0x35374e, 1)
        vertex(ring[(j + 1) % ring.length], 0x35374e, 1)
      }
      if (r.boost || i === 0) {
        const trail = course(r.s - (r.boost ? 7 : 4.4))
        for (const dir of [-1, 1]) {
          vertex(road(a, r.x + dir * 0.78, 0.14), 0x17182e, 1)
          vertex(road(rear, r.x + dir * 1.15, 0.15), glow, r.boost ? 0.76 : 0.37)
          vertex(road(rear, r.x + dir * 2.2, 0.15), 0x37384c, 1)
          vertex(road(rear, r.x + dir * 2.2, 0.15), 0x37384c, 1)
          vertex(road(rear, r.x + dir * 1.15, 0.15), glow, r.boost ? 0.76 : 0.37)
          vertex(road(trail, r.x + dir * 1.24, 0.14), 0x37384c, 1)
        }
      }
    }
    for (const sign of [-1, 1]) {
      const side = (u, h, d) => v(u * sign, h, d),
        edge = side(1.67, 0.08, 1.7),
        tip = side(span, high, 2.45)
      if (car) {
        const buffer = data.array
        for (const [mat, coords] of carMesh(model)) {
          const color = palette[mat],
            scale = (sign > 0 ? 0.94 : 1) / 255
          const red = (color >> 16) * scale,
            green = ((color >> 8) & 255) * scale,
            blue = (color & 255) * scale
          for (let j = 0; j < coords.length; j += 4) {
            const u = coords[j] * sign,
              h = 1.08 + coords[j + 1] + u * roll,
              d = coords[j + 2],
              back = d * c + u * s,
              light = coords[j + 3]
            buffer[k++] = x + u * c - d * s
            buffer[k++] = y + h * cos - back * sin
            buffer[k++] = z + h * sin + back * cos
            buffer[k++] = red * light
            buffer[k++] = green * light
            buffer[k++] = blue * light
          }
        }
        if (ship.wing) {
          const rise = 0.45 + 0.32 * ship.wing
          quad(
            side(1.45, 0.25, 0.6),
            side(3, rise, 1.8),
            side(3, rise, 2.56),
            side(1.45, 0.25, 2.18),
            tint
          )
          quad(
            side(1.45, 0.25, 2.18),
            side(3, rise, 2.56),
            side(3, rise + 0.09, 2.56),
            side(1.45, 0.34, 2.18),
            accent
          )
        }
      } else {
        tri(nose, edge, hood, body, sign > 0 ? 0.84 : 1)
        tri(edge, tail, hood, body, sign > 0 ? 0.87 : 0.98)
        {
          const fair = side(0.57, 0.53, 1.24)
          tri(hood, side(0.43, 0.61, -0.89), fair, 0x152238)
          tri(hood, tail, fair, 0x303754)
          quad(
            side(0.48, 0.46, 1.54),
            side(0.63, 0.49, 1.37),
            side(1.21, 0.28, 2.57),
            side(0.92, 0.23, 2.66),
            tint
          )
          quad(
            side(0.16, 0.56, 1.64),
            side(0.26, 0.53, 1.64),
            side(0.27, 0.25, 2.65),
            side(0.17, 0.27, 2.65),
            accent
          )
          if (design) {
            const shape = design[5].map(([u, d]) => side(u, (u - 0.55) * design[3], d))
            for (let j = 2; j < shape.length; j++)
              tri(shape[0], shape[j - 1], shape[j], tint, 0.85 + 0.03 * j)
          }
        }
        quad(
          side(0.84, 0.07, -1.83),
          tip,
          side(span - 0.19, high - 0.24, 2.75),
          side(0.96, -0.22, 2.38),
          tint
        )
        tri(side(1.32, 0.13, 0.07), tip, edge, accent)
        quad(
          side(1.72, 0.14, 1.81),
          side(span - 0.1, high, 2.28),
          side(span - 0.13, high, 2.53),
          side(1.79, 0.12, 2.12),
          body
        )
        tri(
          tip,
          side(span - 0.32, high + 1.1 + (ship.wing || 0) * 0.14, 1.36),
          side(span - 0.45, high - 0.15, 2.36),
          tint
        )
        tri(nose, hood, side(0.59, 0.45, 0.05), 0x183656)
      }
      if (ship.pigment === 3 || ship.pigment === 4) {
        const h = car ? (model === firstCar + 6 ? 0.85 : 0.61) : 0.36
        const n = ship.pigment === 4 ? 5 : 1
        for (let j = 0; j < n; j++) {
          const z = 1.15 + (1.42 * j) / n,
            end = z + 1.42 / n
          for (let f = 0; f < (n === 1 ? 1 : 2); f++) {
            const x = 0.23 + f * 0.25
            quad(
              side(x, h, z),
              side(x + 0.25, h, z),
              side(x + 0.25, h, end),
              side(x, h, end),
              (j + f) % 2 ? 0x101423 : 0xfffaef
            )
          }
        }
      }
      const exhaust = (u, h, d) => side(1.12 + u, h - 0.03, 2.77 + d)
      const length = (r.boost ? 3.7 : 0.85 + r.v / 145) * (1 + 0.06 * Math.sin(36 * t))
      // Reuse each ring across adjacent faces. Keep the exact silhouette
      // and the same number of segments at every distance.
      const section = ([cs, sn]) => {
        const point = (radius, d) => exhaust(radius * cs, radius * sn, d)
        return [
          point(0.66, -1.66),
          point(0.62, 0),
          point(0.67, -0.22),
          point(0.66, -0.08),
          point(0.51, 0.2),
          point(0.48, 0.21),
          point(0.34, 0.32)
        ]
      }
      let prev = section(nozzleRing[0])
      const flame = exhaust(0, 0, length),
        core = exhaust(0, 0, length + 0.08)
      for (let j = 0; j < 8; j++) {
        const next = section(nozzleRing[j + 1])
        quad(prev[0], next[0], next[1], prev[1], j < 4 ? 0x505570 : 0x25283d)
        quad(prev[2], next[2], next[3], prev[3], ship.nozzle === 1 ? glow : accent)
        quad(prev[1], next[1], next[4], prev[4], j % 2 ? 0x485273 : 0x1c2037)
        // Bright combustion core with a coloured rim, even at low resolution.
        facet(flame, prev[5], next[5], glow, 0xf7ffff, 1.15)
        facet(core, prev[6], next[6], glow, 0xe9ffff, 1.55)
        prev = next
      }
      quad(
        side(0, 0.23, 2.76),
        side(0.64, 0.18, 2.77),
        side(0.63, -0.24, 2.76),
        side(0, -0.27, 2.76),
        0x1c2037
      )
      quad(
        side(0, 0.08, 2.79),
        side(0.61, 0.05, 2.79),
        side(0.61, -0.02, 2.79),
        side(0, -0.02, 2.79),
        accent
      )
      if (r.team !== undefined)
        quad(
          side(0, 1.42, 1),
          side(0.72, 1.42, 1),
          side(0.72, 1.26, 1),
          side(0, 1.26, 1),
          r.team ? 0x50f9ff : 0xffbd50
        )
      if (r.shield || g.combat?.target === r)
        quad(
          side(2.9, 1.6, 2.9),
          side(3, 1.6, 2.9),
          side(3, -0.75, 2.9),
          side(2.9, -0.75, 2.9),
          r.shield ? 0x5effff : 0xffbd37
        )
    }
  }
  return function draw(g, p, course, camera, t) {
    k = 0
    const w = climate(g.variant),
      led = rgb(w.led),
      shade = rgb(w.shade),
      lit = rgb(w.lit)
    if (previousCourse !== course || style !== w) {
      previousCourse = course
      strips.fill(null)
    }
    if (style !== w) {
      style = w
      vec(uniforms.haze.value, rgb(w.fog))
      vec(sky.material.uniforms.top.value, rgb(w.sky[0]))
      vec(sky.material.uniforms.sun.value, rgb(w.sky[4]))
      vec(sky.material.uniforms.middle.value, rgb(w.sky[1]))
      sky.material.uniforms.planet.value.set(w.planetX || 0, w.orbital ? w.planetRadius : 0)
    }
    let start = Math.floor((p.s - 20) / 5) * 5,
      a = course(start)
    // Looking down from the top of a loop exposes its approach and exit
    // simultaneously. Close the gaps outside the high-detail stream.
    for (const stunt of g.track.stunts ?? []) {
      if (stunt.type !== 'loop' || stunt.s > p.s + 480 || stunt.s + stunt.length < p.s - 28) continue
      const low = stunt.s - 145,
        high = stunt.s + stunt.length + 145
      const deck = (from, to) => {
        if (from >= to) return
        let front = course(from)
        for (let m = from; m < to; m += 8) {
          const back = course(Math.min(to, m + 8))
          quad(
            road(front, -11, -0.25),
            road(front, 11, -0.25),
            road(back, 11, -0.25),
            road(back, -11, -0.25),
            0x303247
          )
          front = back
        }
      }
      deck(low, Math.min(start, high))
      deck(Math.max(p.s + 290, low), high)
    }
    for (let m = start; m < p.s + 290;) {
      const distance = m - p.s
      const band = distance < 68 ? 0 : distance < 90 ? 1 : distance < 100 ? 2 : distance < 185 ? 3 : 4
      const step = distance > 90 && m % 10 === 0 ? 10 : 5
      const index = (m / 5) & 63
      const strip = strips[index]
      if (strip && strip.m === m && strip.step === step && strip.band === band) {
        data.array.set(strip.vertices, k)
        k += strip.vertices.length
        m += step
        a = strip.end
        continue
      }
      const first = k
      const b = course(m + step)
      const ac = Math.cos(a.pitch),
        as = Math.sin(a.pitch),
        bc = Math.cos(b.pitch),
        bs = Math.sin(b.pitch)
      function ribbon(x, y, u, v, color) {
        quad(
          [a.x + x, a.y + y * ac, a.z + y * as],
          [a.x + u, a.y + v * ac, a.z + v * as],
          [b.x + u, b.y + v * bc, b.z + v * bs],
          [b.x + x, b.y + y * bc, b.z + y * bs],
          color
        )
      }
      // Interpolated edge lighting in the existing mesh, no extra draw pass.
      const asphalt = m % 20 === 0 ? 0x303247 : 0x37394e
      ribbon(-7.55, 0, 7.55, 0, asphalt)
      for (const dir of [-1, 1]) {
        const inside = road(a, dir * 7.55),
          outside = road(a, dir * 11)
        const nextIn = road(b, dir * 7.55),
          nextOut = road(b, dir * 11)
        const power = 0.46 + w.wet * 0.32
        vertex(inside, asphalt, 1)
        vertex(outside, led, power)
        vertex(nextOut, led, power)
        vertex(inside, asphalt, 1)
        vertex(nextOut, led, power)
        vertex(nextIn, asphalt, 1)
        ribbon(dir * 10.8, 0, dir * 10.8, 0.85, 0x171934)
        ribbon(dir * 10.8, 0.85, dir * 11.1, 0.85, led)
        if (band < 2) {
          ribbon(dir * 9.2, 0.018, dir * 9.75, 0.018, 0x1a2031)
          ribbon(dir * 9.8, 0.03, dir * 9.9, 0.03, 0xfff6dc)
        }
        ribbon(dir * 9.85, 0.02, dir * 10.65, 0.02, m % 20 === 0 ? 0xffebba : led)
        if (m % 15 !== 0) ribbon(dir * 3.25, 0.035, dir * 3.36, 0.035, 0xa2a6b9)
        if (a.loop && m % 20 === 0) {
          const stripe = (x, h) => road(a, dir * x, h)
          const rear = (x, h) => road(b, dir * x, h)
          quad(stripe(8.6, 0.06), stripe(9.35, 0.06), rear(8.6, 0.06), rear(7.85, 0.06), 0xffc543)
        }
        if (!a.stunt) {
          ribbon(dir * 11, -0.65, dir * 20, -2, shade)
          if (m % 20 === 0 && band === 0) {
            box(a.x + dir * 11, a.y, a.z, 0.12, 1.45, 0.36, 0x1c1c36)
            box(a.x + dir * 11, a.y + 1.45, a.z, 0.16, 0.18, 0.4, led)
          }
        }
        if (!a.stunt && m % 20 === 0 && band < 4) {
          const h = 19 + Math.sin(m * 3.2 + dir * 7) * 11
          const low = a.y - 11
          const x = a.x + dir * (26 + Math.cos(m) * 5)
          if (w.city) {
            box(x, a.y - 17, a.z, 7, h + 16, 8, shade)
            box(x, a.y + h - 1, a.z, 7.12, 0.38, 8.12, led)
            // Window strips are flush against the facade. Avoid drawing
            // the five faces of a box for each narrow band of light.
            const wall = x - dir * 7.12
            // Separate the window rows into occupied and dark apartments.
            for (let j = 0; j < 5; j++) {
              const y = a.y + h - 4 - j * 4
              const count = band < 3 ? 5 : 1
              for (let col = 0; col < count; col++) {
                const z = a.z - 6 + (col * 12) / count
                const to = z + 12 / count - 0.42
                const occupied = Math.sin(m * 0.77 + j * 11 + col * 2.1 + dir * 4.1)
                quad(
                  [wall, y, z],
                  [wall, y, to],
                  [wall, y + 0.68, to],
                  [wall, y + 0.68, z],
                  occupied < -0.25 ? shade : occupied > 0.72 ? 0xffdf9c : j % 2 ? lit : led,
                  occupied < -0.25 ? 1.4 : 0.8
                )
              }
            }
          } else {
            const ridge = (u, y, d) => [x + dir * u, a.y + y, a.z + d]
            const top = ridge(14, h, -4),
              peak = ridge(35, h * 1.38, -11),
              bay = ridge(8, h * 0.52, 4)
            const wall = ridge(4, h * 0.4, -17),
              near = ridge(-7, -5, 16),
              toe = ridge(-9, -6, -6),
              far = ridge(-7, -4, -18)
            quad(ridge(-16, -4, -12), ridge(4, -7, -12), ridge(4, -7, 12), ridge(-16, -4, 12), shade)
            // Warm rims fade into the shadow at the foot of each cliff.
            const key = dir > 0 ? 0.82 : 1.08
            facet(peak, top, ridge(58, -6, 24), shade, lit, key)
            facet(peak, top, wall, shade, lit, key * 0.67)
            facet(top, bay, wall, shade, lit, key)
            facet(top, bay, ridge(29, -7, 25), shade, lit, 0.56)
            facet(bay, toe, wall, shade, lit, 0.39)
            facet(wall, far, toe, shade, lit, 0.72)
            const seam = ridge(1, h * 0.22, 2)
            facet(bay, near, seam, shade, lit, key * 0.95)
            facet(bay, seam, toe, shade, lit, key * 0.68)
            facet(seam, near, toe, shade, lit, 0.42)
            facet(bay, near, ridge(29, -7, 25), shade, lit, key * 0.64)
            if (m % 40 === 0 && band < 3) {
              const post = ridge(-8, 0, 6)
              box(post[0], low, post[2], 0.22, 16, 0.22, shade)
              box(post[0], a.y + 4, post[2], 0.55, 0.7, 1.9, led)
            }
          }
        }
      }
      strips[index] = { m, step, band, end: b, vertices: data.array.slice(first, k) }
      m += step
      a = b
    }
    const goal = g.track.length
    if (goal - p.s < 280 && goal - p.s > -12) {
      const gate = course(goal)
      for (const side of [-1, 1]) {
        box(gate.x + side * 10.65, gate.y, gate.z, 0.44, 8.7, 0.5, 0x17182e)
        box(gate.x + side * 10.65, gate.y, gate.z + 0.51, 0.26, 8.7, 0.07, 0xffd628)
      }
      box(gate.x, gate.y + 8.64, gate.z, 11.1, 0.26, 0.55, 0xffdc33)
      for (let j = 0; j < 2; j++) {
        const a = course(goal - 1 + j),
          b = course(goal + j)
        for (let n = -10; n < 10; n++) {
          const color = (n + j) % 2 ? 0xfffaee : 0x15132e
          quad(road(a, n, 0.08), road(a, n + 1, 0.08), road(b, n + 1, 0.08), road(b, n, 0.08), color)
          quad(
            road(gate, n, 7 + j * 0.8),
            road(gate, n + 1, 7 + j * 0.8),
            road(gate, n + 1, 7.8 + j * 0.8),
            road(gate, n, 7.8 + j * 0.8),
            color
          )
        }
      }
    }
    for (const e of g.layout) {
      if (e.s < p.s - 12 || e.s > p.s + 250) continue
      const a = course(e.s)
      for (const j of e.walls) {
        if (j === e.hitLane) continue
        const x = lanes[j] + (g.rule === 'storm' ? offset(e, g.time) : 0)
        quad(
          road(a, x - 2.55, 0),
          road(a, x + 2.55, 0),
          road(a, x + 2.55, 2.4),
          road(a, x - 2.55, 2.4),
          0xff3836
        )
        for (let l = -2; l < 2; l++)
          quad(
            road(a, x + l, 0.4),
            road(a, x + l + 0.46, 0.4),
            road(a, x + l + 1, 2),
            road(a, x + l + 0.54, 2),
            0xffedc1
          )
      }
      if (e.pad) {
        const b = course(e.s - 8),
          d = course(e.s + 8)
        for (const j of [e.lane, g.rule === 'storm' ? fork(e) : -1]) {
          if (j < 0) continue
          const x = lanes[j]
          quad(
            road(b, x - 2.6, 0.12),
            road(b, x + 2.6, 0.12),
            road(d, x + 2.6, 0.12),
            road(d, x - 2.6, 0.12),
            j === e.lane ? 0x11e4ff : 0xffb52e
          )
          tri(road(b, x - 1.8, 0.2), road(b, x + 1.8, 0.2), road(a, x, 0.2), 0xeaffff)
        }
      }
    }
    for (const [i, r] of g.enemies.entries())
      if (
        !r.out &&
        !r.cloak &&
        r.s > p.s - 5 &&
        r.s < p.s + 220 &&
        !(Math.abs(r.s - p.s) < 4 && Math.abs(r.x - p.x) < 3)
      )
        craft(g, r, i + 1, t, course)
    if (!g.cockpit) craft(g, p, 0, t, course)
    for (const q of g.combat?.shots || []) {
      if (q.s < p.s - 8 || q.s > p.s + 250) continue
      // The missile follows the local track normal, even through a loop.
      const a = course(q.s),
        h = 1.42 + 3.25 * Math.sin(Math.min(1, q.remaining / q.duration) * 2.67)
      const cs = Math.cos(a.flightPitch),
        sn = Math.sin(a.flightPitch)
      const point = (x, y, d) => [
        a.x + q.x + x - d * a.dx,
        a.y + a.air + (h + y) * cs - d * sn,
        a.z + (h + y) * sn + d * cs
      ]
      const nose = point(0, 0, -1.6),
        flame = point(0, 0, 3.9)
      const ring = [point(-0.31, 0, 0.5), point(0, 0.31, 0.5), point(0.31, 0, 0.5), point(0, -0.31, 0.5)]
      for (let j = 0; j < 4; j++) {
        const left = ring[j],
          right = ring[(j + 1) % 4]
        tri(nose, left, right, j % 2 ? 0xff3d1c : 0xff9b2d)
        tri(flame, left, right, j % 2 ? 0xffb12a : 0xfffa99)
      }
    }
    for (const e of g.combat?.explosions || []) {
      if (e.s < p.s - 34 || e.s > p.s + 250) continue
      const a = course(e.s + e.age * 39),
        u = e.age / e.duration
      for (let j = 0; j < 13; j++) {
        const d = (1 - u) * 0.8
        box(
          a.x + e.x + Math.sin(j * 13) * u * 5,
          a.y + a.air + Math.cos(a.flightPitch) * (1 + u * (j % 6)),
          a.z + Math.sin(a.flightPitch) * (1 + u * (j % 6)) + Math.cos(j * 13) * u * 4,
          d,
          d * 2,
          d,
          e.blocked ? 0x33ffff : j % 2 ? 0xff6324 : 0xffdc56
        )
      }
    }
    geo.setDrawRange(0, k / 6)
    data.clearUpdateRanges()
    data.addUpdateRange(0, k)
    data.needsUpdate = true
    if (flight.parent !== scene) scene.add(flight)
    camera.updateMatrixWorld()
    renderer.render(scene, camera)
  }
}
