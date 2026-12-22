import * as T from 'three'
import { atTime } from './replay.js'

export function createGhost(scene, ship) {
  const ghost = ship.clone()
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { alpha: { value: 0 } },
    vertexShader: `
      varying vec3 n;
      varying vec3 pos;
      void main(){
        n=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        pos=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 pos;
      uniform float alpha;
      void main(){
        float rim=pow(1.-abs(dot(normalize(n),normalize(pos))),1.6);
        float stripes=.7+.3*sin(gl_FragCoord.y*1.45);
        gl_FragColor=vec4(.04,.88,1.,alpha*stripes*(.15+.7*rim));
        #include <colorspace_fragment>
      }`
  })
  ghost.traverse((o) => {
    if (o.isMesh) o.material = material
  })
  const marker = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      color: 0x6cffff,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide
    })
  )
  marker.geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, 0.5, 0, 0, 0, 0, 1, 0.5, 0, 0, -0.69, 0], 3)
  )
  marker.geometry.setIndex([0, 1, 3, 1, 2, 3])
  scene.add(ghost, marker)
  return function update(game, menu, course) {
    ghost.visible = marker.visible = false
    if (!game.solo || menu > 0 || !game.ghost) return
    const r = atTime(game.ghost, game.time)
    if (!r) return
    const ds = r.s - game.player.s,
      dx = r.x - game.player.x
    if (ds < -1 || ds >= 240) return
    const opacity = Math.min(1, (Math.hypot(ds, dx) - 2) / 5, (240 - ds) / 100)
    if (opacity <= 0.01) return
    const c = course(r.s)
    material.uniforms.alpha.value = opacity
    ghost.visible = marker.visible = true
    const size = Math.max(0.65, ds * 0.017)
    marker.scale.setScalar(size)
    const cp = Math.cos(c.flightPitch),
      sp = Math.sin(c.flightPitch)
    const h = 2.8 + size * 0.75
    marker.position.set(c.x + r.x, c.y + c.air + cp * h, c.z + sp * h)
    marker.rotation.x = c.flightPitch
    marker.material.opacity = opacity
    ghost.position.set(c.x + r.x, c.y + c.air + cp * 1.05, c.z + sp * 1.05)
    ghost.rotation.set(c.flightPitch, -Math.atan(c.dx) - r.vx * 0.008, r.roll, 'XYZ')
  }
}
