import * as T from 'three'

// Impact immunity lasts longer than the shower, so every hit can reuse this pool.
const count = 96
const gravity = 24

export function createSparks(scene) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage)
  const directions = new T.BufferAttribute(new Float32Array(count * 16), 4).setUsage(T.DynamicDrawUsage)
  const uv = [],
    indices = []
  const particles = []
  for (let i = 0; i < count; i++) {
    const j = 4 * i
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    uv.push(0, 0, 1, 0, 0, 1, 1, 1)
    particles.push({})
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('direction', directions)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec4 direction;
      varying vec2 vUv;
      varying float heat;
      void main(){
        vUv=uv;
        heat=direction.w;
        vec4 p=modelViewMatrix*vec4(position,1.);
        // Extrude across the direction of travel in view space.
        vec3 travel=mat3(modelViewMatrix)*direction.xyz;
        vec2 tangent=travel.xy-p.xy*(travel.z/p.z);
        vec2 normal=normalize(vec2(-tangent.y,tangent.x)+vec2(.0001));
        p.xy+=normal*(uv.y*2.-1.)*.074*heat;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float heat;
      void main(){
        float core=1.-abs(vUv.y*2.-1.);
        float glow=core*core*smoothstep(.0,.78,vUv.x);
        vec3 color=mix(vec3(1.,.062,.002),vec3(1.,.92,.46),glow*heat);
        gl_FragColor=vec4(color,glow*heat*1.45);
        #include <colorspace_fragment>
      }`
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 6
  scene.add(mesh)

  let lastRace,
    lastTime = 0,
    lastHits = 0,
    started = -Infinity,
    origin,
    contactX,
    speed
  function burst(race, t) {
    const r = race.player
    started = t
    const rail = Math.abs(r.x) > 8.1
    const side = Math.sign(r.x)
    origin = r.s + (rail ? 0 : 1.65)
    const { dx, dy } = race.course(r.s)
    speed = r.v / Math.hypot(1, dx, dy)
    contactX = r.x + (rail ? side * 1.82 : 0)
    for (const p of particles) {
      const rand = Math.random
      p.life = 0.24 + rand() * 0.31
      p.x = rail ? 0 : (rand() - 0.5) * 3.4
      p.y = rail ? 0.45 + rand() * 0.65 : 0.55 + rand() * 0.88
      p.s = rand() * 1.9 - 0.95
      p.vx = rail ? -side * (2 + rand() * 18) : (rand() < 0.5 ? -1 : 1) * (5 + rand() * 17)
      p.vy = rand() * 17 - 6
      p.drag = 3 + rand() * 21
      p.bounce = (p.vy + Math.sqrt(p.vy * p.vy + 2 * gravity * p.y)) / gravity
    }
  }

  function point(out, p, t, course, travel) {
    const s = origin + p.s + travel - p.drag * t
    const { x, y, z, air, flightPitch } = course(s)
    const b = t - p.bounce
    const height =
      b <= 0
        ? p.y + p.vy * t - 0.5 * gravity * t * t
        : 0.45 * (gravity * p.bounce - p.vy) * b - 0.5 * gravity * b * b
    const h = 0.06 + Math.max(0, height)
    out.set(
      x + contactX + p.x + p.vx * t,
      y + air + h * Math.cos(flightPitch),
      z + h * Math.sin(flightPitch)
    )
    return s
  }
  const head = new T.Vector3(),
    tail = new T.Vector3()
  return function update(race, t, course) {
    if (race.clip) {
      mesh.visible = false
      return
    }
    if (race !== lastRace || race.time < lastTime || race.hits < lastHits) {
      started = -Infinity
      lastHits = 0
    }
    if (race.hits > lastHits) burst(race, t)
    lastHits = race.hits
    lastTime = race.time
    lastRace = race
    const age = t - started
    mesh.visible = age >= 0 && age < 0.55
    if (!mesh.visible) return
    // Move head and tail along the same advancing camera frame, even in turns.
    const travel = speed * (age + 0.012)
    let j = 0
    for (const p of particles) {
      if (age >= p.life) continue
      const behind = race.player.s - point(head, p, age + 0.012, course, travel)
      if (behind > 6) continue
      point(tail, p, Math.max(0, age - 0.024), course, travel)
      const heat = Math.min(1, (p.life - age) * 7, 6 - behind)
      for (let k = 0; k < 4; k++) {
        const v = k % 2 ? head : tail
        positions.setXYZ(j, v.x, v.y, v.z)
        directions.setXYZW(j, head.x - tail.x, head.y - tail.y, head.z - tail.z, heat)
        j++
      }
    }
    geometry.setDrawRange(0, (j / 4) * 6)
    positions.needsUpdate = directions.needsUpdate = true
  }
}
