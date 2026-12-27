import { patternGLSL } from './paint-patterns.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Only rigid hull panels share the draw. Keep the original triangles and
// normals, including wing kits. Animated engines and number plates stay separate.
export function packedHull(model) {
  const uniforms = { time: { value: 0 }, pigment: { value: 0 } }
  const surface = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
 varying vec3 pointOnHull;attribute vec3 finish;attribute vec3 coat;
 varying vec3 paint;varying vec3 n;varying vec3 eye;varying vec3 info;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   pointOnHull=position;paint=finish;info=coat;n=normalMatrix*normal;eye=-p.xyz;
   gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 ${patternGLSL}
 varying vec3 pointOnHull;
 varying vec3 paint;varying vec3 n;varying vec3 eye;varying vec3 info;
 uniform float time,pigment;
 void main(){
   vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),V=normalize(eye);
   vec3 R=reflect(-V,N),L=normalize(vec3(.48,.76,.44));
   float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
   float polish=1.-info.x;
   vec3 base=paint;
   if(info.y>.25&&pigment>2.5){base=patterned(base,pointOnHull,pigment,time);}
   else if(info.y>.5&&pigment>.5){
     base=pigment>1.5?vec3(.91,.48,.065):mix(base,.55+.44*cos(vec3(.0,2.,4.)+time*1.8+R.y*4.),.65);
   }
   vec3 c=base*(.43+max(dot(N,L),0.)*1.07)+info.z*base;
   c+=vec3(.48,.77,1.)*(.12+polish)*(.57*rim+.24*smoothstep(.3,.39,R.y));
   c+=vec3(1.,.92,.72)*pow(max(dot(R,L),0.),16.+58.*polish)*1.1;
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`
  })
  let joined,
    hidden = []
  function reset() {
    for (const part of hidden) part.layers.enable(0)
    hidden = []
    if (joined) {
      model.remove(joined)
      joined.geometry.dispose()
      joined = null
    }
  }
  function build() {
    model.updateWorldMatrix(true, true)
    const inverse = model.matrixWorld.clone().invert()
    const panels = []
    model.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent || o.material.map || !o.material.isMeshStandardMaterial)
        return
      const m = o.material,
        g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      for (const attr of Object.keys(g.attributes))
        if (!['position', 'normal'].includes(attr)) g.deleteAttribute(attr)
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      const count = g.attributes.position.count
      const tint = new Float32Array(3 * count),
        coat = new Float32Array(3 * count)
      const meta = [
        m.roughness,
        m.name === 'Vermilion' ? 1 : ['Amber', 'Porcelain', 'Carbon'].includes(m.name) ? 0.5 : 0,
        m.name === 'Core' || m.name === 'Plasma' ? 1.5 : 0
      ]
      for (let i = 0; i < count; i++) {
        m.color.toArray(tint, 3 * i)
        coat.set(meta, 3 * i)
      }
      g.setAttribute('finish', new T.BufferAttribute(tint, 3))
      g.setAttribute('coat', new T.BufferAttribute(coat, 3))
      panels.push(g)
      hidden.push(o)
    })
    if (!panels.length) return
    const geometry = mergeGeometries(panels)
    for (const part of panels) part.dispose()
    if (!geometry) {
      hidden = []
      return
    }
    joined = new T.Mesh(geometry, surface)
    joined.name = 'Formation'
    model.add(joined)
    for (const part of hidden) part.layers.disable(0)
  }
  return {
    reset,
    update(t, pigment) {
      if (!joined) build()
      uniforms.time.value = t
      uniforms.pigment.value = pigment
    }
  }
}
