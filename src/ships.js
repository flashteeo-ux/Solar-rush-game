import { firstCar } from './airframes.js'
import { packedHull } from './formation.js'
import { decodeLook } from './finish-code.js'
import { altitude } from './storm.js'
import { enamel } from './cinema.js'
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
        float f=pow(1.-vUv.y,1.65)*(.68+.32*pow(cos(13.*vUv.y),2.));
        gl_FragColor=vec4(mix(color,vec3(1.),f*f),f*.8);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(geometry, material)
}

export function makeShips(scene, source) {
  const veil = new T.MeshBasicMaterial({
    color: 0x55ffff,
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
  const phaseSkin = new T.MeshBasicMaterial({
    color: 0xb592ff,
    transparent: true,
    opacity: 0.21,
    depthWrite: false
  })
  const glow = halo()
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
    const factory = [...model.children]
    const materials = {}
    model.traverse((o) => {
      if (o.isMesh) {
        const key = o.material.name
        if (!materials[key]) materials[key] = o.material.clone()
        o.material = materials[key]
      }
    })
    let damage = 0
    const coating = enamel(materials)
    let pigment = 0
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
      const flap = !index ? new T.Mesh(new T.BoxGeometry(0.73, 0.064, 0.47), materials.Titanium) : null
      if (flap) {
        model.add(flap)
        flap.position.set(side * 1.14, 0.46, 2.45)
      }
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
      engines.push({ flame, flare, glint, light, side, flap })
    }
    group.add(model, shadow)
    scene.add(group)

    const equip = customParts(model, materials)
    let airframe = 0,
      finish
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
        badge.layers.enable(1)
        model.add(badge)
      }
      badge.position.set(
        0,
        airframe >= firstCar ? (airframe === firstCar + 6 ? 0.85 : 0.6) : airframe ? 0.566 : 0.599,
        airframe >= firstCar ? 1.79 : 1.7305
      )
      badge.rotation.x = -Math.PI / 2 + (airframe ? 0 : Math.atan(0.2443))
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
    const stockModel = index ? [4, 0, 0, 0, 1, 2, 3][index % 7] : 0
    const packed = index ? packedHull(model) : null
    const banner = index
      ? new T.Mesh(new T.BoxGeometry(1.14, 0.12, 0.16), new T.MeshBasicMaterial())
      : null
    if (banner) {
      banner.position.set(0, 1.57, 1.1)
      banner.visible = false
      model.add(banner)
    }
    const originals = new Map()
    let effect = null
    function skin(next) {
      if (next === effect) return
      for (const [node, original] of originals) node.material = original
      originals.clear()
      effect = next
      if (next)
        model.traverse((o) => {
          if (o.isMesh && !o.material.transparent) {
            originals.set(o, o.material)
            o.material = next
          }
        })
    }
    let previousLook,
      wing = 0
    function remote(id = stockModel, look) {
      if (look && previousLook === look && airframe === id) return
      if (look) {
        paint(0, decodeLook(look, id))
        previousLook = look
        return
      }
      if (previousLook) paint(index % paints.length)

      if (!index || id === airframe) return
      skin(null)
      packed?.reset()
      airframe = id
      for (const piece of factory) piece.visible = !airframe
      equip({ airframe })
    }
    function paint(i, workshop) {
      skin(null)
      packed?.reset()
      previousLook = null
      const custom = workshop?.enabled ? workshop : null
      wing = custom?.wing || 0
      const [main, body, accent, glow] = custom?.colors ?? paints[i].slice(1)
      pigment = custom?.pigment || 0
      finish = [main, body, accent, glow]
      airframe = custom?.airframe ?? (index ? stockModel : 0)
      for (const piece of factory) piece.visible = !airframe
      equip(custom ?? { airframe })
      {
        numberPlate(custom, body)
        nozzle = custom?.engine ?? 0
        wideWing = !!(airframe || custom?.wing)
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
    function position(r, course, t, menu, heading, garage, distance = 0) {
      const { x, y, z, dx, flightPitch, air, jump } = course(r.s)
      if (banner) {
        banner.visible = r.team !== undefined && !r.cloak
        if (banner.visible) banner.material.color.set(r.team ? 0x50f9ff : 0xffbd50)
        if (!effect && !r.phase && !r.cloak) packed.update(t, pigment)
      }
      coating(t, pigment, damage)
      skin(r.cloak ? veil : r.phase ? phaseSkin : null)
      const angle = Math.atan(dx)
      group.position.set(x + r.x + menu * 2.45, y + air + altitude(r), z)
      group.rotation.set(flightPitch, -angle, 0, 'XYZ')
      const hover = Math.sin(t * 2.2 + index) * 0.071
      model.position.y = 1.01 + hover + menu * 0.16
      model.rotation.set(
        -menu * 0.048 + 0.012 * Math.sin(t * 1.8 + index) - 0.05 * r.impact,
        -menu * 0.59 + heading - r.vx * (r.drifting ? 0.018 : 0.008),
        r.roll + 0.014 * Math.cos(t * 1.5),
        'YXZ'
      )
      // Keep hull geometry, body kit and paint stable. Fade only projected lighting.
      const fade = T.MathUtils.smoothstep(distance, 42, 105)
      shadow.visible = !r.cloak && !jump && !altitude(r) && fade < 1
      shadow.position.set(-0.23 + 0.54 * r.roll, 0.078, 0.42 + hover * 2)
      shadow.rotation.y = model.rotation.y
      shadow.scale.x = 1 - 0.22 * Math.abs(r.roll)
      shadow.material.opacity = (0.56 - hover * 0.75) * (1 - fade)
      const drive = r.boost ? 1 : r.v / 230
      for (const { flame, flare, glint, light, side, flap } of engines) {
        if (flap) flap.rotation.x = 0.08 + (r.boost ? -0.34 : 0) + side * r.roll * 0.58
        flame.visible = glint.visible = flare.visible = !r.cloak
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
        const pulse =
          nozzle === 3 ? 1.18 + 0.14 * Math.cos(t * 31) : nozzle === 1 ? 1 + 0.23 * Math.sin(t * 24) : 1
        flame.scale.set(
          nozzle === 2 ? 1.22 : 1,
          nozzle === 2 ? 0.82 : 0.68,
          (0.35 + drive * (r.trail && r.boost ? 6.8 : 5)) * flicker * pulse
        )
        flare.material.opacity = (0.43 + drive * 0.32) * flicker * (1 - 0.68 * fade)
        flare.scale.set(2.35 + drive * 1.4, 1.62 + drive, 1)
        light.position.set(side * 1.15, -model.position.y + 0.14, 3.48 + drive)
        light.material.opacity = 0.53 * (1 - fade)
        light.visible = !r.cloak && !garage && !jump && !altitude(r) && fade < 1
      }
    }
    const setKit = addKits(model, materials)
    let active
    function kit(id) {
      if (airframe) id = 0
      if (active === id) return
      skin(null)
      packed?.reset()
      active = id
      setKit(id)
      if (!index) model.traverse((o) => o.layers.enable(1))
    }
    kit(index % 3)
    return {
      group,
      paint,
      position,
      remote,
      kit,
      damage(n) {
        damage = n
      },
      get wing() {
        return wing
      },
      get nozzle() {
        return nozzle
      },
      get pigment() {
        return pigment
      },
      get airframe() {
        return airframe
      },
      get finish() {
        return finish
      },
      get wideWing() {
        return wideWing
      }
    }
  }
  return Array.from({ length: 14 }, (_, index) => make(index))
}
