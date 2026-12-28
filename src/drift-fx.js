import * as T from 'three'

// One reusable particle pool, aligned with the surface normal through loops.
export function driftFX(scene) {
  const count = 84 + 3 * 28
  // Reuse six surface samples per trail instead of evaluating the whole
  // course at every spark. Visible particles span at most five metres.
  const surface = new Array(6)
  const up = new Float32Array(6),
    forward = new Float32Array(6)
  const liftNoise = Float32Array.from({ length: count }, (_, i) => Math.sin(i * 37))
  const spread = Float32Array.from({ length: count }, (_, i) => Math.sin(i * 14))
  const geometry = new T.BufferGeometry()
  const xyz = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const state = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', xyz)
  geometry.setAttribute('state', state)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { height: { value: 0 } },
    vertexShader: `
    attribute vec3 state;
    uniform float height;
    varying vec3 effect;
    void main(){
      effect=state;
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(height*state.y/max(.5,-eye.z),3.,92.);
    }`,
    fragmentShader: `
    varying vec3 effect;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float d=dot(q,q);
      if(effect.z==0.){
        float cloud=1.-smoothstep(.02,1.,d);
        gl_FragColor=vec4(mix(vec3(.46,.52,.62),vec3(.96,.94,.88),cloud),cloud*effect.x);
      }else{
        q.x-=q.y*.58*effect.z;
        float hot=1.-smoothstep(.0,1.,dot(q*vec2(4.,1.),q*vec2(4.,1.)));
        gl_FragColor=vec4(1.,.32+.65*hot,.05+.55*hot,hot*effect.x);
      }
    }`
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  points.renderOrder = 7
  scene.add(points)
  let last = -1,
    previous
  return (race, p, course, renderer, menu) => {
    const t = race.time
    if (previous !== race || t < last || menu) last = -1
    previous = race
    const active = p.drifting && !menu && !p.finish
    if (active) last = t
    let used = 0
    if (!menu && last >= 0 && t - last < 0.29) trail(p, last, 84)
    // Batch nearby visible rivals in the same draw as the local pilot.
    if (!menu)
      for (const other of race.enemies) {
        if (used + 28 > count) break
        if (
          !other.drifting ||
          other.cloak ||
          other.out ||
          other.finish ||
          other.s < p.s - 3 ||
          other.s > p.s + 75
        )
          continue
        trail(other, t, 28)
      }
    points.visible = used > 0
    if (!used) return
    geometry.setDrawRange(0, used)
    material.uniforms.height.value = renderer.domElement.height
    xyz.needsUpdate = state.needsUpdate = true
    function trail(p, last, size) {
      const boost = p.driftTime > 0
      // Interpolate normals, since pitch wraps from 2π to 0 at loop exits.
      for (let m = 0; m <= 5; m++) {
        surface[m] = course(p.s - 2.1 - m)
        up[m] = Math.cos(surface[m].pitch)
        forward[m] = Math.sin(surface[m].pitch)
      }
      const start = used
      used += size
      for (let i = start; i < used; i++) {
        const side = i % 2 ? 1 : -1,
          smoke = i - start < (size * 2) / 7
        const seed = (i * 0.61803399) % 1
        const age = ((last * (smoke ? 3.5 : 6) + seed) % 1) + (t - last) * (smoke ? 3.5 : 6)
        if (age >= 1) {
          state.setXYZ(i, 0, 0, 0)
          continue
        }
        const distance = age * (smoke ? 5 : 4.2)
        const m = Math.floor(distance),
          frac = distance - m
        const a = surface[m],
          b = surface[m + 1]
        const lift = 0.32 + age * (smoke ? 1.26 : 2.1 + liftNoise[i]) - age * age * (smoke ? 0 : 1.25)
        const x = p.x + side * (1.55 + age * (1.45 + spread[i])) - p.vx * age * 0.054
        xyz.setXYZ(
          i,
          a.x + (b.x - a.x) * frac + x,
          a.y + (b.y - a.y) * frac + lift * (up[m] + (up[m + 1] - up[m]) * frac),
          a.z + (b.z - a.z) * frac + lift * (forward[m] + (forward[m + 1] - forward[m]) * frac)
        )
        state.setXYZ(
          i,
          Math.max(0, 1 - age) * (smoke ? 0.39 : 1.6),
          smoke ? 0.55 + age * 1.75 : 0.14 + (boost ? 0.22 : 0.1) * (1 + seed),
          smoke ? 0 : side
        )
      }
    }
  }
}
