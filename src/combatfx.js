import { fireball } from './cinema.js'
import * as T from 'three'
import { halo, texture } from './materials.js'
import { clamp } from './race.js'

// One draw call per detailed projectile. Build the nozzle, fins and warhead
// into a single coloured, faceted shell aligned with local -Z.
function rocketBody() {
  const xyz = [],
    rgb = []
  function append(geometry, colour) {
    const { position } = geometry.attributes
    const tint = new T.Color(colour)
    for (let i = 0; i < (geometry.index?.count ?? position.count); i++) {
      const j = geometry.index?.getX(i) ?? i
      xyz.push(position.getX(j), position.getY(j), position.getZ(j))
      rgb.push(tint.r, tint.g, tint.b)
    }
    geometry.dispose()
  }
  function hull(front, rear, length, z, colour) {
    append(
      new T.CylinderGeometry(front, rear, length, 10).rotateX(-Math.PI / 2).translate(0, 0, z),
      colour
    )
  }
  hull(0, 0.2, 0.64, -0.88, 0xff4d23)
  hull(0.2, 0.2, 1.18, 0.03, 0xe1e5ee)
  hull(0.21, 0.21, 0.14, -0.31, 0x303442)
  hull(0.21, 0.21, 0.18, 0.21, 0xffb000)
  hull(0.2, 0.16, 0.3, 0.75, 0x323645)
  hull(0.14, 0.18, 0.18, 0.98, 0x808ca5)
  for (let i = 0; i < 4; i++) {
    append(
      new T.BoxGeometry(0.4, 0.06, 0.42)
        .rotateY(-0.48)
        .translate(0.32, 0, 0.64)
        .rotateZ((Math.PI * (i + 0.5)) / 2),
      0xf34a1d
    )
  }
  const body = new T.BufferGeometry()
  body.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  body.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  body.computeVertexNormals()
  return new T.Mesh(body, new T.MeshLambertMaterial({ vertexColors: true }))
}

// Project both the vehicle and its effects from the same track frame. On
// inverted sections "up" is the local road normal, not world Y.
function place(obj, course, s, x, h, slope = 0) {
  const c = course(s)
  obj.position.set(c.x + x, c.y + c.air + h * Math.cos(c.flightPitch), c.z + h * Math.sin(c.flightPitch))
  obj.rotation.set(c.flightPitch, -Math.atan(c.dx + slope), 0, 'XYZ')
}

// Model a launch above the canopy, with a shallow dive to the target.
// The longitudinal and lateral coordinates still come from the simulation.
function altitude(shot, distance) {
  const remaining = shot.remaining + distance / Math.max(1, shot.v)
  return 1.42 + 3.25 * Math.sin(Math.min(1, remaining / shot.duration) * 2.67)
}

function lockSprite() {
  const map = texture(256, 256, (ctx) => {
    ctx.translate(128, 128)
    ctx.lineJoin = 'round'
    ctx.shadowColor = '#100916'
    ctx.shadowBlur = 5
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(45, 71)
      ctx.lineTo(83, 71)
      ctx.lineTo(102, 52)
      ctx.lineTo(102, 27)
      ctx.strokeStyle = '#411025'
      ctx.lineWidth = 13
      ctx.stroke()
      ctx.strokeStyle = '#fff0de'
      ctx.lineWidth = 7
      ctx.stroke()
      ctx.strokeStyle = '#ff3919'
      ctx.lineWidth = 4
      ctx.stroke()
    }
    ctx.fillStyle = '#ff4924'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-24, -103)
    ctx.lineTo(24, -103)
    ctx.lineTo(0, -80)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  })
  const reticle = new T.Sprite(
    new T.SpriteMaterial({ map, depthWrite: false, depthTest: false, fog: false })
  )
  reticle.renderOrder = 1000
  return reticle
}

// Fresnel rim lets the camera see through the centre of the field. The
// advancing horizontal bands give a readable boundary in a crowded grid.
function barrier() {
  const shape = new T.SphereGeometry(1, 30, 18)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying float edge, height;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*normal);
        edge=1.-clamp(dot(n,normalize(-mv.xyz)),0.,1.);
        height=position.y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying float edge,height;
      uniform float clock;
      void main(){
        float line=1.-smoothstep(.004,.023,abs(fract(height*2.8-clock*.84)-.5));
        float wave=pow(max(0.,cos(height*5.-clock*6.)),10.);
        float rim=pow(edge,2.);
        float opacity=.045+rim*1.15+.18*line+.12*wave;
        gl_FragColor=vec4(mix(vec3(.006,.31,.85),vec3(.31,1.,1.),rim+.38*wave),opacity);
        #include <colorspace_fragment>
      }`
  })
  const field = new T.Mesh(shape, mat)
  field.scale.set(4.15, 2.25, 4.8)
  return field
}

// The bright streaks from every explosion share a single instance buffer.
const particles = 36,
  maxBursts = 16
function debris(group) {
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending
    }),
    particles * maxBursts
  )
  sparks.frustumCulled = false
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(sparks)
  const node = new T.Object3D(),
    tint = new T.Color(),
    direction = new T.Vector3()
  const forward = new T.Vector3(0, 0, 1)
  const paths = Array.from({ length: particles }, (_, i) => {
    const a = 2.39996 * i
    const energy = 5 + Math.sin(31 * i) * 3
    return new T.Vector3(energy * Math.cos(a), Math.sin(19 * i) * 5 + 1.2, energy * Math.sin(a))
  })
  return {
    reset() {
      sparks.count = 0
    },
    emit(burst, u, blocked, low) {
      const length = low ? particles / 2 : particles
      const f = 1 - (1 - u) ** 2.5
      for (let i = 0; i < length; i++) {
        direction.copy(paths[i])
        node.position.copy(burst.position)
        direction.applyQuaternion(burst.quaternion)
        node.position.addScaledVector(direction, f)
        node.quaternion.setFromUnitVectors(forward, direction.normalize())
        const r = (1 - u) * (0.05 + 0.04 * (i % 3))
        node.scale.set(r, r, r * 8)
        node.updateMatrix()
        tint.set(i % 4 === 0 ? 0xffffff : blocked ? 0x22baff : i % 2 === 0 ? 0xff6211 : 0xffba26)
        sparks.setMatrixAt(sparks.count, node.matrix)
        sparks.setColorAt(sparks.count++, tint)
      }
    },
    commit() {
      sparks.visible = sparks.count > 0
      if (!sparks.visible) return
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor.needsUpdate = true
    }
  }
}

export function createCombatFX(scene, camera) {
  const group = new T.Group()
  scene.add(group)
  const glow = halo()
  function flare(size) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false })
    )
    sprite.scale.setScalar(size)
    return sprite
  }
  const marker = lockSprite()
  group.add(marker)
  const bubble = barrier(),
    shell = rocketBody()
  const jet = new T.ConeGeometry(0.18, 2.3, 8).rotateX(Math.PI / 2).translate(0, 0, 2.2)
  const plumes = [0xff6618, 0xff1339, 0x36edff].map(
    (colour) => new T.MeshBasicMaterial({ color: colour })
  )
  const shock = new T.RingGeometry(0.89, 1, 54)
  const fragments = debris(group)
  function pool(create) {
    const list = []
    return (i) => {
      if (i < 0) {
        for (const item of list) item.visible = false
        return
      }
      if (!list[i]) {
        list[i] = create()
        group.add(list[i])
      }
      list[i].visible = true
      return list[i]
    }
  }
  const shields = pool(() => bubble.clone())
  const rockets = pool(() => {
    const obj = shell.clone()
    const head = flare(2.2)
    head.position.z = 1.1
    obj.add(new T.Mesh(jet, plumes[0]), head)
    return obj
  })
  // All camera-facing exhaust sprites share a single additive draw, even
  // during an eight-pilot salvo. Cap follows the projectile limit below.
  const trail = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    }),
    20 * 9
  )
  trail.frustumCulled = false
  trail.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const ball = new T.Object3D(),
    tint = new T.Color()
  group.add(trail)
  const bursts = pool(() => {
    const root = new T.Group()
    const shockwave = new T.Mesh(
      shock,
      new T.MeshBasicMaterial({
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false
      })
    )
    shockwave.rotation.x = -Math.PI / 2
    root.add(flare(1), shockwave, fireball())
    return root
  })
  return function update(g, course, menu, quality) {
    group.visible = !!g.combat && menu < 0.12
    if (!group.visible) return
    const { shots, explosions, target } = g.combat
    const p = g.player
    shields(-1)
    bursts(-1)
    rockets(-1)
    trail.count = 0
    fragments.reset()
    let fields = 0,
      rounds = 0,
      tail = 0,
      blasts = 0
    bubble.material.uniforms.clock.value = g.time
    for (const r of g.field) {
      if (r.cloak || !(r.shield > 0) || r.s < p.s - 5 || r.s > p.s + 180) continue
      const field = shields(fields++)
      place(field, course, r.s, r.x, 1.12)
    }
    for (const shot of shots) {
      if (shot.s < p.s - 5 || shot.s > p.s + 220 || rounds >= 20) continue
      const obj = rockets(rounds++)
      const slope = shot.vx / Math.max(1, shot.v)
      const h = altitude(shot, 0)
      place(obj, course, shot.s, shot.x, h, slope)
      obj.rotation.x += Math.atan(h - altitude(shot, 1))
      const mat = plumes[shot.owner === p ? 0 : shot.target === p ? 1 : 2]
      const [flame, head] = obj.children
      flame.material = mat
      head.material.color.copy(mat.color)
      head.scale.setScalar(3 + 0.6 * Math.sin(83 * g.time))
      const n = quality < 0.74 ? 5 : 9
      for (let i = 0; i < n; i++) {
        const d = 1.45 + (i * 10) / n
        if (shot.s - d < p.s - 4) break

        place(ball, course, shot.s - d, shot.x - slope * d, altitude(shot, d))
        ball.scale.setScalar(1.35 + (i / n) * 1.75)
        ball.quaternion.copy(camera.quaternion)
        ball.updateMatrix()
        trail.setMatrixAt(tail, ball.matrix)
        trail.setColorAt(tail++, tint.copy(mat.color).multiplyScalar((1 - i / n) ** 2 * 0.85))
      }
    }
    trail.count = tail
    trail.visible = tail > 0
    if (tail) {
      trail.instanceMatrix.needsUpdate = true
      trail.instanceColor.needsUpdate = true
    }
    for (const fx of explosions) {
      const u = clamp(fx.age / fx.duration, 0, 1)
      const s = fx.s + fx.age * 39
      if (s < p.s - 6 || s > p.s + 235 || blasts >= maxBursts) continue
      const root = bursts(blasts++)
      place(root, course, s, fx.x, 0.5 + u * 1.2)
      const [light, ring, fire] = root.children
      fire.visible = !fx.blocked && quality > 0.64
      fire.material.uniforms.age.value = u
      fire.scale.setScalar(3.2 + 8 * Math.sqrt(u))
      fire.position.y = u * 1.9
      const strength = (1 - u) ** 2
      light.material.color.set(fx.blocked ? 0x39edff : 0xff7623)
      light.material.opacity = Math.min(1, strength * 1.5)
      light.scale.setScalar(12 + u * 14)
      ring.scale.setScalar(1 + 8 * Math.sqrt(u))
      ring.material.opacity = strength * 0.7
      ring.material.color.copy(light.material.color)
      fragments.emit(root, u, fx.blocked, quality < 0.74)
    }
    fragments.commit()
    marker.visible = !!target && !g.photo && target.s > p.s && g.time > 0 && !p.finish
    if (marker.visible) {
      place(marker, course, target.s, target.x, 1.31)
      const dist = marker.position.distanceTo(camera.position)
      marker.scale.setScalar(clamp(8.9 + 0.25 * Math.sin(g.time * 12), dist * 0.14, dist * 0.52))
      marker.material.color.set(target.shield > 0 ? 0x78eeff : 0xffffff)
    }
  }
}
