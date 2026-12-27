import * as T from 'three'
import { blocks, beacons } from './free.js'

export function district(renderer, ship) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.2, 1300)
  scene.fog = new T.FogExp2(0xc98bb9, 0.0027)
  scene.background = scene.fog.color
  const sky = new T.Mesh(
    new T.SphereGeometry(1080, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;void main(){vec3 v=normalize(dir);float d=distance(v,normalize(vec3(-.44,.23,-1.)));vec3 c=mix(vec3(.64,.28,.53),vec3(.032,.04,.22),smoothstep(0.,.73,v.y));gl_FragColor=vec4(c+vec3(1.,.61,.23)*(.13/max(.04,d)-.1+1.-smoothstep(.103,.105,d)),1.);
 #include <colorspace_fragment>
 }`
    })
  )
  scene.add(sky, new T.HemisphereLight(0xffede1, 0x82b9ff, 2.1))
  const key = new T.DirectionalLight(0xffcf9a, 3.1)
  key.position.set(-100, 65, -220)
  scene.add(key)
  const box = new T.BoxGeometry(),
    matrix = new T.Matrix4()
  const layer = (n, mat) => {
    const mesh = new T.InstancedMesh(box, mat, n)
    scene.add(mesh)
    return (i, x, y, z, w, h, d, c) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, new T.Color(c))
    }
  }
  const wall = new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.24 })
  wall.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 city;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n city=(instanceMatrix*vec4(position,1.)).xyz;'
      )
    s.fragmentShader =
      'varying vec3 city;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 float u=abs(normal.y)<.65?city.x+city.z:0.;
 float cell=sin(floor(u*.33)*4.2+floor(city.y*.28)*6.61);
 totalEmissiveRadiance+=step(.2,fract(u*.33))*step(.46,fract(city.y*.28))*mix(vec3(.03,.06,.15),vec3(.52,.59,.79),step(.66,cell));`
      )
  }
  const tower = layer(blocks.length, wall),
    edge = layer(blocks.length * 2 + 27, new T.MeshBasicMaterial())
  blocks.forEach(({ x, z, h, w }, i) => {
    tower(i, x, h / 2, z, w * 2, h, 2 * w, [0x242647, 0x224777, 0x482e5e][i % 3])
    edge(2 * i, x, h, z, w * 2 + 0.3, 0.8, 2 * w + 0.3, i % 4 ? 0x5bcfff : 0xff6756)
    edge(2 * i + 1, x, h + 3, z, w, 6, w, 0x393950)
  })
  edge(288, 0, -1, 0, 2000, 2, 2000, 0x212648)
  for (let i = 0; i < 13; i++) {
    edge(289 + i, i * 80 - 480, 0.03, 0, 0.65, 0.08, 960, 0x59daff)
    edge(302 + i, 0, 0.03, i * 80 - 480, 960, 0.08, 0.65, 0xfb7ecc)
  }
  const geo = new T.TorusGeometry(10, 0.55, 7, 40),
    mat = new T.MeshBasicMaterial({ color: 0xffdf4c, fog: false })
  const rings = beacons.map(([x, y, z]) => {
    const o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    scene.add(o)
    return o
  })
  return (g, t, aspect) => {
    const p = g.player,
      s = Math.sin(g.yaw),
      c = Math.cos(g.yaw)
    const back = g.cockpit ? -2.8 : Math.min(12, 6 + g.y * 0.24)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.position.set(p.x - back * s, g.y + (g.cockpit ? 1.6 : 4.8), g.z + back * c)
    camera.rotation.set(g.vy * 0.009 - (g.cockpit ? 0 : 0.14), -g.yaw, p.roll * 0.24, 'YXZ')
    sky.position.copy(camera.position)
    rings.forEach((r, i) => {
      r.visible = !g.found.has(i)
      r.lookAt(p.x, g.y, g.z)
    })
    const home = ship.group.parent
    scene.add(ship.group)
    ship.group.visible = !g.cockpit
    ship.damage(g.hits)
    ship.kit(g.chassis)
    ship.position(
      p,
      () => ({ x: 0, y: g.y, z: g.z, dx: 0, air: 0, flightPitch: 0, jump: true }),
      t,
      0,
      0,
      false
    )
    ship.group.rotation.set(g.vy * 0.009, -g.yaw, 0, 'YXZ')
    try {
      renderer.render(scene, camera)
    } finally {
      home.add(ship.group)
    }
  }
}
