import { addKits, customParts } from './bodykits.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import model from '../public/models/solaris.glb?url'
import { halo, texture } from './materials.js'

export const paints = [
  ['Solaris', '#f32a0b', '#f5f1ea', '#ffb318', '#1ee8ff'],
  ['Volt', '#dbfb15', '#242431', '#ffe647', '#e1ff29'],
  ['Lagoon', '#04e6d2', '#0360a5', '#ffffff', '#37ffff'],
  ['Nova', '#ff326b', '#421e75', '#ffa73c', '#f48aff'],
  ['Eclipse', '#ffae0a', '#121422', '#f4ead5', '#ff782c'],
  ['Pulse', '#b615ff', '#1c1043', '#45fff2', '#ff3aa1']
]

export async function loadShip() {
  const gltf = await new GLTFLoader().loadAsync(model)
  return gltf.scene
}

function flameMesh() {
  const geometry = new T.CylinderGeometry(0.03, 0.44, 1, 18, 1, true)
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, 0, 0.5)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { color: { value: new T.Color() } },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 color;
      void main(){
        float f=pow(1.-vUv.y,1.35);
        gl_FragColor=vec4(mix(color,vec3(1.),f*f),f*.8);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(geometry, material)
}

// Distant gliders project to just a few pixels. Keep their silhouettes,
// cockpit, striped fins and paired exhausts in a single draw call per pilot.
function silhouette(index, material) {
  const hull = new T.BufferGeometry()
  const positions = []
  const colors = []
  const tint = new T.Color()
  function face(color, ...points) {
    tint.set(color)
    for (let i = 1; i < points.length - 1; i++) {
      positions.push(...points[0], ...points[i], ...points[i + 1])
      for (let j = 0; j < 3; j++) colors.push(tint.r, tint.g, tint.b)
    }
  }
  const [, main, body, accent, glow] = paints[index]
  const nose = [0, -0.2, -3.1],
    roof = [0, 0.62, 0.85],
    rear = [0, 0.18, 2.85]
  for (const side of [-1, 1]) {
    const wing = [side * 2.4, 0.28, 2.15],
      end = [side * 1.92, -0.35, 2.65],
      mid = [side * 0.92, 0.16, 0.8]
    face(main, nose, wing, mid)
    face(0x16182b, nose, mid, roof)
    face(body, mid, roof, rear, wing)
    face(0x29293a, wing, end, [0, -0.4, 2.85], rear)
    face(main, [1.85 * side, 0, 0.12], wing, [2.3 * side, 1.27, 2.59])
    face(accent, wing, [2.3 * side, 1.27, 2.59], [2.1 * side, 0.3, 2.67])
    const edge = (x, y, z) => [x * side, y, z]
    face(main, mid, edge(1.08, 0.39, 1.53), edge(1.61, 0.26, 1.75), wing)
    face(
      main,
      edge(0.4, 0.31, 2.62),
      edge(1.66, 0.31, 2.55),
      edge(1.36, 0.51, 1.1),
      edge(0.44, 0.45, 1.08)
    )
    face(
      body,
      edge(0.6, 0.34, 2.64),
      edge(1.13, 0.34, 2.6),
      edge(1.04, 0.54, 1.1),
      edge(0.56, 0.47, 1.09)
    )
    face(
      0xfe4317,
      edge(0.04, 0.04, 2.91),
      edge(0.56, 0.16, 2.91),
      edge(0.56, 0.02, 2.91),
      edge(0.04, -0.05, 2.91)
    )
    face(
      0x303745,
      edge(0.04, 0, 2.89),
      edge(0.67, 0.22, 2.89),
      edge(0.67, 0.14, 2.95),
      edge(0.04, -0.13, 2.97)
    )
    face(
      main,
      edge(1.8, 0.17, 1.3),
      edge(2.35, 1.23, 2.77),
      edge(1.71, 1.01, 2.55),
      edge(1.56, 0.21, 2.32)
    )
    // Rounded nacelles and concentric exhaust rings read at ~20 pixels
    // without the per-material draw costs of the near-field gliders.
    const ring = (i, r, z) => {
      const a = (i * Math.PI) / 6
      return edge(1.15 + 0.63 * r * Math.cos(a), -0.04 + 0.52 * r * Math.sin(a), z)
    }
    for (let k = 0; k < 12; k++) {
      const band = (color, r, z, r2, z2) =>
        face(color, ring(k, r, z), ring(k + 1, r, z), ring(k + 1, r2, z2), ring(k, r2, z2))
      band(k < 6 ? body : main, 0.88, 1.8, 1, 2.59)
      band(0x111320, 1, 2.59, 0.95, 2.78)
      band(k < 6 ? 0x77839b : 0x393d4f, 0.95, 2.78, 0.88, 2.83)
      band(0x222133, 0.88, 2.83, 0.78, 2.85)
      band(glow, 0.78, 2.85, 0.6, 2.87)
      face(0xfbffff, ring(k, 0.6, 2.87), ring(k + 1, 0.6, 2.87), edge(1.15, -0.04, 2.87))
    }
  }
  hull.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  hull.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(hull, material)
}

export function makeShips(scene, source) {
  const glow = halo()
  const lodMaterial = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const silhouettes = paints.map((_, i) => silhouette(i, lodMaterial))
  const shadowMap = texture(256, 256, (c) => {
    c.filter = 'blur(9px)'
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(120, 28)
    c.lineTo(136, 28)
    c.lineTo(226, 178)
    c.lineTo(202, 219)
    c.lineTo(54, 219)
    c.lineTo(30, 178)
    c.fill()
  })
  function make(index) {
    const group = new T.Group(),
      model = source.clone()
    const materials = {}
    model.traverse((o) => {
      if (o.isMesh) {
        const key = o.material.name
        if (!materials[key]) materials[key] = o.material.clone()
        o.material = materials[key]
      }
    })
    const shadow = new T.Mesh(
      new T.PlaneGeometry(6.1, 8.45),
      new T.MeshBasicMaterial({
        map: shadowMap,
        color: 0x090615,
        transparent: true,
        opacity: 0.82,
        depthWrite: false
      })
    )
    shadow.geometry.rotateX(-Math.PI / 2)
    shadow.renderOrder = 1
    const engines = []
    for (const side of [-1, 1]) {
      const flame = flameMesh()
      const flare = new T.Sprite(
        new T.SpriteMaterial({
          map: glow,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false
        })
      )
      const glint = flare.clone()
      glint.scale.set(3.95, 0.24, 1)
      const light = new T.Mesh(
        new T.PlaneGeometry(2.9, 4.6),
        new T.MeshBasicMaterial({
          map: glow,
          transparent: true,
          blending: T.AdditiveBlending,
          opacity: 0.53,
          depthWrite: false
        })
      )
      light.rotation.x = -Math.PI / 2
      light.renderOrder = 2
      flame.position.set(1.15 * side, -0.04, 2.871)
      flare.position.copy(flame.position)
      flare.position.z += 0.13
      glint.position.copy(flare.position)
      model.add(flare, flame, glint, light)
      engines.push({ flame, flare, light, side })
    }
    const distant = silhouettes[0].clone()
    group.add(model, shadow, distant)
    scene.add(group)

    const equip = index === 0 ? customParts(model, materials) : null
    let badge,
      nozzle = 0,
      wideWing = false
    function numberPlate(custom, background) {
      if (!custom) {
        if (badge) badge.visible = false
        return
      }
      if (!badge) {
        const map = texture(192, 256, () => {})
        badge = new T.Mesh(new T.PlaneGeometry(0.754, 1.119), new T.MeshBasicMaterial({ map }))
        // The rear number panel descends 0.2443 m per metre along the deck.
        badge.position.set(0.012, 0.408 + 0.7295 * 0.2443 + 0.013, 1.7305)
        badge.rotation.x = -Math.PI / 2 + Math.atan(0.2443)
        badge.layers.enable(1)
        model.add(badge)
      }
      badge.visible = true
      const map = badge.material.map
      const c = map.image.getContext('2d')
      c.fillStyle = background
      c.fillRect(0, 0, 192, 256)
      const color = new T.Color(background)
      c.fillStyle = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b > 0.25 ? '#161326' : '#f8f9ff'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'italic 900 230px sans-serif'
      c.fillText(String(custom.number).padStart(2, '0'), 91, 133, 166)
      map.needsUpdate = true
    }
    function paint(i, workshop) {
      distant.geometry = silhouettes[i].geometry
      const custom = !index && workshop?.enabled ? workshop : null
      const [main, body, accent, glow] = custom?.colors ?? paints[i].slice(1)
      if (!index) {
        equip(custom)
        numberPlate(custom, body)
        nozzle = custom?.engine ?? 0
        wideWing = !!custom?.wing
      }
      for (const [name, color] of Object.entries({
        Vermilion: main,
        Porcelain: body,
        Amber: accent,
        Plasma: glow
      })) {
        if (materials[name]) materials[name].color.set(color)
      }
      if (materials.Plasma) materials.Plasma.emissive.set(glow)
      for (const e of engines) {
        e.flame.material.uniforms.color.value.set(glow)
        e.flare.material.color.set(glow)
        e.light.material.color.set(glow)
      }
    }
    paint(index % paints.length)
    function position(r, course, t, menu, heading, garage, detail = true) {
      const { x, y, z, dx, flightPitch, air, jump } = course(r.s)
      const angle = Math.atan(dx)
      group.position.set(x + r.x + menu * 2.45, y + air, z)
      group.rotation.set(flightPitch, -angle, 0, 'XYZ')
      const hover = Math.sin(t * 2.2 + index) * 0.071
      model.position.y = 1.01 + hover + menu * 0.16
      model.rotation.set(
        -menu * 0.048 + 0.012 * Math.sin(t * 1.8 + index) - 0.05 * r.impact,
        -menu * 0.59 + heading - r.vx * 0.008,
        r.roll + 0.014 * Math.cos(t * 1.5),
        'YXZ'
      )
      model.visible = detail
      shadow.visible = detail && !jump
      distant.visible = !detail
      if (!detail) {
        distant.position.copy(model.position)
        distant.quaternion.copy(model.quaternion)
        return
      }
      shadow.position.set(-0.12, 0.078, 0.33)
      shadow.rotation.y = model.rotation.y
      shadow.material.opacity = 0.79 - hover * 0.75
      const drive = r.boost ? 1 : r.v / 230
      for (const { flame, flare, light, side } of engines) {
        if (!index && r.trail && r.boost) {
          flame.material.uniforms.color.value.set([0, 0x42edff, 0xff8324, 0xff38bc][r.trail])
          flame.userData.tint = true
        } else if (flame.userData.tint) {
          flame.material.uniforms.color.value.copy(flare.material.color)
          flame.userData.tint = false
        }
        if (r.police) {
          const shade = Math.sin(10 * t) * side > 0 ? 0xff2551 : 0x227bff
          flare.material.color.set(shade)
          light.material.color.set(shade)
        }
        const flicker = 0.93 + 0.08 * Math.sin(31 * t + index + side * 2)
        const pulse = nozzle === 1 ? 1 + 0.23 * Math.sin(t * 24) : 1
        flame.scale.set(
          nozzle === 2 ? 1.22 : 1,
          nozzle === 2 ? 0.82 : 0.68,
          (0.35 + drive * (r.trail && r.boost ? 6.8 : 5)) * flicker * pulse
        )
        flare.material.opacity = (0.56 + drive * 0.38) * flicker
        flare.scale.set(2.35 + drive * 1.4, 1.62 + drive, 1)
        light.position.set(side * 1.15, -model.position.y + 0.14, 3.48 + drive)
        light.visible = !garage && !jump
      }
    }
    const setKit = addKits(model, materials)
    let active
    function kit(id) {
      if (active === id) return
      active = id
      setKit(id)
      if (!index) model.traverse((o) => o.layers.enable(1))
    }
    kit(index % 3)
    return {
      group,
      paint,
      position,
      kit,
      get wideWing() {
        return wideWing
      }
    }
  }
  return Array.from({ length: 14 }, (_, index) => make(index))
}
