import * as T from 'three'
import { trainingPath } from './practice.js'

// Build once per sector, including the airborne centreline over jumps.
// Distance is in course metres so the far side of a loop never bleeds through.
export function trainingLine(parent, g, course) {
  const line = trainingPath(g)
  const positions = [],
    uv = [],
    indices = []
  const { start, end } = g.practice
  const count = Math.ceil((end - start) / 2)
  for (let i = 0; i <= count; i++) {
    const s = start + ((end - start) * i) / count
    const a = course(s),
      x = a.x + line(s)
    const y = a.y + a.air + 0.3 * Math.cos(a.flightPitch)
    const z = a.z + 0.3 * Math.sin(a.flightPitch)
    for (const side of [-1, 1]) {
      positions.push(x + side * 0.8, y, z)
      uv.push(side, s)
    }
    const j = i * 2
    if (i < count) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { metres: { value: 0 } },
    vertexShader: `varying vec2 coord;
      void main(){ coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 coord;uniform float metres;
      void main(){
        float d=coord.y-metres;
        if(d<0.||d>175.) discard;
        float x=abs(coord.x);
        float v=mod(coord.y+1.6*x,12.);
        float arrow=1.-smoothstep(1.4,1.65,v);
        float stripe=1.-smoothstep(.15,.32,x);
        float fade=smoothstep(1.8,7.,d)*(1.-smoothstep(100.,175.,d));
        gl_FragColor=vec4(mix(vec3(.2,1.,.55),vec3(.88,1.,.76),arrow),fade*(.17+.78*max(stripe,arrow)));
      }`
  })
  const mesh = new T.Mesh(geometry, material)
  parent.add(mesh)
  return {
    update(s, t, menu, live) {
      mesh.visible = live.showLine && !live.photo && !live.clip
      material.uniforms.metres.value = s
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      material.dispose()
    }
  }
}
