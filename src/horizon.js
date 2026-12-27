import * as T from 'three'
import { climate } from './climate.js'
import { halo } from './materials.js'

// A single shared allocation per view. Place scenery in track metres so
// moving the camera never changes the phase of wind or falling water.
export function surroundings(scene, camera) {
  const group = new T.Group()
  scene.add(group)
  const parts = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.53, metalness: 0.26 }),
    720
  )
  const leaves = new T.InstancedMesh(new T.ConeGeometry(0.95, 1, 6), new T.MeshLambertMaterial(), 190)
  const lights = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 420)
  const spray = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: halo(), transparent: true, opacity: 0.49, depthWrite: false }),
    140
  )
  const batches = [parts, leaves, lights, spray]
  group.add(...batches)
  for (const mesh of batches) {
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const obj = new T.Object3D(),
    color = new T.Color()
  function piece(mesh, c, x, y, z, w, h, d, tilt = 0, yaw = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(0, yaw, tilt)
    if (mesh === spray) obj.quaternion.copy(camera.quaternion)
    obj.updateMatrix()
    mesh.setMatrixAt(mesh.count, obj.matrix)
    mesh.setColorAt(mesh.count++, color.set(c))
  }
  const rain = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, aspect: { value: 1 } },
      vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 p;uniform float clock,aspect;
 float bead(vec2 uv,float seed){
 vec2 cell=floor(uv);float a=fract(sin(dot(cell,vec2(16.7,39.73))+seed)*1973.);
 vec2 v=(fract(uv)-.3-.4*vec2(a,fract(a*38.4)))*vec2(1.,.74);
 float r=length(v)*mix(8.,23.,a);
 float lip=smoothstep(.6,.9,r)*(1.-smoothstep(.9,1.,r));
 return (.3*lip+.7*(1.-smoothstep(.0,.04,length(v+vec2(.02,-.03)))))*smoothstep(.35,.9,a);
 }
 void main(){vec2 q=p*vec2(aspect,1.);
 float a=bead(q*9.+vec2(0.,clock*.43),1.)+bead(q*19.+vec2(.1,clock*.17),4.);
 gl_FragColor=vec4(.76,.92,1.,a*smoothstep(.09,.48,length(p-.5)));}`
    })
  )
  rain.frustumCulled = false
  rain.renderOrder = 2000
  scene.add(rain)
  return (g, p, course, t, high, inside, menu) => {
    const w = climate(g.variant)
    rain.visible = inside && !!w.rain
    rain.material.uniforms.clock.value = t
    rain.material.uniforms.aspect.value = camera.aspect
    for (const m of batches) m.count = 0
    const span = high ? 290 : 155
    if (w.city) {
      for (let j = 0; j < (high ? 20 : 9); j++) {
        const gap = ((((j * 67 + t * (j % 2 ? -22 : 39) - p.s) % 320) + 320) % 320) - 30
        const a = course(p.s + gap)
        if (a.stunt) continue
        const side = j % 2 ? 1 : -1,
          y = a.y + 13 + (j % 4) * 6,
          x = a.x + side * (8 + 5 * Math.sin(t * 0.4 + j))
        piece(parts, 0x485783, x, y, a.z, 2.65, 0.7, 5, 0.12 * side)
        piece(parts, 0xaac8df, x, y + 0.25, a.z, 5, 0.19, 1.9)
        for (const sign of [-1, 1]) {
          piece(
            lights,
            side === 1 ? 0xff9563 : w.led,
            x + sign * 1.05,
            y,
            a.z + side * 2.6,
            0.38,
            0.36,
            0.38
          )
          piece(lights, w.led, x + sign * 1.05, y, a.z + side * 4, 0.14, 0.11, 2.5)
        }
      }
    } else if (!w.orbital && !w.ember && !w.underwater && !w.plasma) {
      const humid = w.snow || g.variant % 4 === 2 || [7, 12, 13, 19].includes(g.variant)
      for (let i = Math.floor((p.s - 22) / 16); i * 16 < p.s + span; i++) {
        const a = course(i * 16)
        if (a.stunt) continue
        const side = i % 2 ? 1 : -1,
          x = a.x + side * (13.6 + 1.6 * Math.sin(i)),
          z = a.z
        const sway = 0.075 * Math.sin(t * 1.9 + i)
        if (humid) {
          const h = 4 + 1.8 * Math.sin(i * 7.41)
          piece(parts, 0x45353c, x, a.y - 1, z, 0.46, h + 6, 0.5, sway * 0.3)
          for (let j = 0; j < 3; j++)
            piece(
              leaves,
              w.snow ? [0x275673, 0xbbe4f3, 0xf4ffff][j] : [0x134346, 0x28725a, 0x54a46f][j],
              x - h * sway * 0.45,
              a.y + h * (0.3 + j * 0.25),
              z,
              1.9 - j * 0.39,
              h * 0.68,
              1.9 - j * 0.4,
              sway
            )
          if (i % 9 === 0) {
            const edge = x + side * 4.8
            piece(parts, w.shade, edge + side * 5, a.y + 4, z, 10, 35, 14)
            for (let j = 0; j < 22; j++) {
              const f = (j * 0.619 + t * (0.49 + 0.02 * (j % 3))) % 1
              piece(
                lights,
                j % 3 ? 0x7ac8de : 0xc6f7ff,
                edge - side * (0.21 + f * 2),
                a.y + 20 - 25 * f * f,
                z + (j % 11) - 5,
                0.26,
                1.8 + 6 * f,
                1.06,
                side * 0.09
              )
              piece(
                spray,
                0xcdfeff,
                edge - side * 2,
                a.y - 1 + Math.sin(t * 3 + j),
                z + (j % 11) - 5,
                6,
                4,
                1
              )
            }
          }
        } else
          for (let j = 0; j < 4; j++)
            piece(
              leaves,
              j % 2 ? 0xac7749 : 0xe1ac62,
              x + 0.28 * j,
              a.y + 0.3,
              z,
              0.19,
              2 + Math.sin(i + j),
              0.18,
              sway + 0.33 * (j - 1)
            )
      }
    }
    const a = course(p.s)
    if (!menu && (p.impact || g.hits >= 2) && !p.cloak && !inside) {
      for (let j = 0; j < 12; j++) {
        const u = (j / 12 + t * 1.42) % 1
        const r = 0.64 + u * 1.5
        piece(
          spray,
          0x2b2535,
          a.x + p.x + 1.6 + u * 0.42 * Math.sin(j),
          a.y + a.air + 1 + u * 1.85,
          a.z + 2.28 + u * 5,
          r,
          r,
          1
        )
        if (p.impact)
          piece(
            parts,
            j % 3 ? 0x443747 : 0xffb536,
            a.x + p.x + Math.sin(j) * u * 5,
            a.y + a.air + 1 + u * 3 - 4 * u * u,
            a.z + 1 + u * 7,
            0.18,
            0.23,
            0.12,
            j + u * 9
          )
      }
    }
    if (g.rule === 'extreme') disaster(g, p, course, t, piece, parts, leaves, lights, spray)
    for (const m of batches) {
      m.visible = m.count > 0
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
    }
  }
}
function disaster(g, p, course, t, put, stone, cone, neon, cloud) {
  for (const e of g.hazards) {
    const gap = e.s - p.s
    if (gap < -24 || gap > 300) continue
    const a = course(e.s),
      x = a.x + e.x
    if (e.kind === 0) {
      put(cone, 0x673342, a.x + 42, a.y + 12, a.z, 29, 54, 29)
      for (let j = 0; j < 25; j++) {
        const u = (j * 0.422 + t * 0.48) % 1
        put(
          neon,
          j % 2 ? 0xff9e23 : 0xfd3111,
          a.x + 42 - u * (42 - e.x) + Math.sin(j) * 3,
          a.y + 39 * (1 - u) + 58 * u * (1 - u),
          a.z + Math.cos(j) * 3,
          0.81,
          0.84,
          1,
          j + t
        )
      }
    } else if (e.kind === 1) {
      for (let j = 0; j < 60; j++) {
        const f = j / 60,
          k = j * 2.4 + t * 5
        put(
          cloud,
          0xc5c8e9,
          x + (2 + 7 * f) * Math.cos(k),
          a.y + f * 30,
          a.z + (2 + 7 * f) * Math.sin(k),
          7 + 9 * f,
          7 + 6 * f,
          1
        )
      }
    } else {
      const collapse = T.MathUtils.smoothstep(165 - gap, 0, 148)
      for (let j = 0; j < 14; j++) {
        const u = collapse * (0.86 + 0.01 * j)
        put(
          stone,
          j % 2 ? 0x523947 : 0x93766a,
          a.x + Math.sign(e.x) * (17 - j * u),
          a.y + 3 + j * 2 * (1 - u),
          a.z + Math.sin(j) * 2,
          5,
          2.2,
          6,
          Math.sign(e.x) * u * j * 0.22
        )
      }
    }
    put(neon, 0xff5423, x, a.y + 0.12, a.z, 5.6, 0.15, 8)
    for (let j = 0; j < 4; j++) put(neon, 0xffdf73, x - 2 + j * 1.34, a.y + 0.28, a.z, 0.39, 0.16, 7)
  }
}

// Integrate the density along the eye ray up to the opaque surface.
// View-dependent glass reflects the sky gradient and passing light strips.
export function atmosphere(material, clock, glass = false) {
  const before = material.onBeforeCompile
  material.customProgramCacheKey = () => (glass ? 'horizon-facade' : 'horizon-rock')
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r)
    s.uniforms.hazeTime = clock
    s.vertexShader =
      'varying vec3 landscape;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n landscape=position;')
    s.fragmentShader =
      'varying vec3 landscape;uniform float hazeTime;\n' +
      s.fragmentShader.replace(
        '#include <fog_fragment>',
        `
 #include <fog_fragment>
 vec3 path=landscape-cameraPosition;
 float len=length(path);
 float density=0.;
 for(int i=0;i<6;i++){
  vec3 q=cameraPosition+path*((float(i)+.5)/6.);
  float band=sin(q.x*.034+q.z*.019+hazeTime*.23)+sin(q.z*.073-q.x*.018+hazeTime*.11);
  float layer=abs(q.y-cameraPosition.y-3.-3.*band);
  density+=exp(-.087*layer)*(.67+band*.16);
 }
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,min(.38,1.-exp(-density*len*.00032)));
 ${
   glass
     ? `
 vec3 n=normalize(cross(dFdx(landscape),dFdy(landscape)));
 vec3 v=reflect(normalize(path),n);
 float shimmer=.5+.5*sin(v.x*23.+v.z*17.+.05*hazeTime);
 float window=1.-smoothstep(.21,.48,abs(fract(landscape.y*.35)-.5));
 float grazing=1.-abs(dot(normalize(path),n));
 gl_FragColor.rgb+=vec3(.2,.35,.48)*max(0.,v.y+.25)*(.4+.6*shimmer)*window*grazing;
 `
     : ''
 }
 `
      )
  }
}
